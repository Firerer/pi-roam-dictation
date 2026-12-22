import { execFile } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";
import { existsSync, readdirSync } from "node:fs";

// Run the native library outside the Pi server. Only audio goes through stdin.
const runner = `
import {TranscribeModel} from 'transcribe-cpp';
const chunks=[];
for await (const chunk of process.stdin) chunks.push(chunk);
const bytes=Buffer.concat(chunks);
const audio=new Float32Array(bytes.length/2);
for(let i=0;i<audio.length;i++) audio[i]=bytes.readInt16LE(2*i)/32768;
const model=await TranscribeModel.load(process.argv[1]);
// A truncated decode (including the repetition guard) throws. Retry only
// that audio in smaller windows rather than losing the entire recording.
async function decode(samples) {
 try {return (await model.transcribe(samples)).text.trim();}
 catch(error){
  if(samples.length<64000)throw error;
  const mid=Math.floor(samples.length/2);
  return (await decode(samples.slice(0,mid)))+' '+(await decode(samples.slice(mid)));
 }
}
try { process.stdout.write(await decode(audio)); }
finally { model.dispose(); }
`;
let busy = false;
export async function recognize(pcm: string): Promise<string> {
	if (busy) throw Error("Dictation already running");
	if (pcm.length > 1280000) throw Error("Recording too long");
	const bytes = Buffer.from(pcm, "base64");
	if (bytes.length % 2 || bytes.length < 6400) return "";
	const base = join(homedir(), ".t3");
	const versions = join(base, "runtime/versions");
	const cwd = readdirSync(versions)
		.filter((v) => /^\d+\.\d+\.\d+$/.test(v))
		.sort((a, b) => b.localeCompare(a, "en", { numeric: true }))
		.map((v) => join(versions, v))
		.find((dir) => existsSync(join(dir, "node_modules/transcribe-cpp")));
	if (!cwd) throw Error("T3 speech runtime unavailable");
	const model = join(base, "userdata/speech/models/Qwen3-ASR-0.6B-Q8_0.gguf");
	busy = true;
	try {
		return await new Promise<string>((resolve, reject) => {
			const child = execFile(
				process.execPath,
				["--input-type=module", "-e", runner, model],
				{ cwd, timeout: 90000, killSignal: "SIGKILL" },
				(error, out) => {
					if (error) reject(Error("Local recognition failed"));
					else resolve(out.trim());
				},
			);
			child.stdin?.on("error", () => {}); // early exit is reported by execFile
			child.stdin?.end(bytes);
		});
	} finally {
		busy = false;
	}
}
