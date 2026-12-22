import { method, obj, Server, str } from "@earendil-works/pi-roam/v1";
import { dictationPlugin } from "./plugin.ts";
export const Speech = dictationPlugin.remote("speech", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({}),
	state: {},
	methods: { transcribe: method(obj({ pcm: str() }), str()) },
});
