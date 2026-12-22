import { defineFacet } from "@earendil-works/pi-roam/v1";
import { admitOwner } from "@earendil-works/pi-roam/v1/server";
import { Speech } from "./contract.ts";
import { recognize } from "./engine.ts";
export default defineFacet((host) => {
	host.serve(Speech, () => ({ transcribe: ({ pcm }) => recognize(pcm) }), { admit: admitOwner, untraced: true });
});
