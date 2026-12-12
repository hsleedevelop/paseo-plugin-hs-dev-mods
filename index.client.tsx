import type { PluginClientContext } from "@getpaseo/plugin/client";
import { Band } from "./client/band";

export default function contribute(client: PluginClientContext) {
  return client.addComposerPillItem({ id: "band", title: "hs-dev band", Component: Band });
}
