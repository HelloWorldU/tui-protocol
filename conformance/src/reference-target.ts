import {
  TerminalProtocolEndpoint,
  contentText,
  type OptionalContentType,
} from "@tui-protocol/terminal";
import type { ConformanceTarget } from "./runner.ts";

/**
 * The project's reference receiver: the terminal module's endpoint without a
 * renderer. It shows how a target adapts a receiver to the suite; it does not
 * exercise rendering or native behavior.
 */
export function createReferenceTarget(
  optionalContentTypes: readonly OptionalContentType[] = ["text/styled", "text/lines"],
): ConformanceTarget {
  const endpoint = new TerminalProtocolEndpoint({ completeBaselineSupported: true, optionalContentTypes });
  return {
    optionalContentTypes,
    write(bytes) {
      const frames = endpoint.push(bytes).responseFrames;
      const output = new Uint8Array(frames.reduce((size, frame) => size + frame.length, 0));
      let offset = 0;
      for (const frame of frames) {
        output.set(frame, offset);
        offset += frame.length;
      }
      return output;
    },
    inspectBlock(contextId, blockId) {
      const block = endpoint.context(contextId)?.blocks.find((candidate) => candidate.id === blockId);
      return block === undefined ? undefined : { text: contentText(block.content), lifecycle: block.lifecycle };
    },
  };
}

/** The default export the command-line runner loads when no target module is given. */
export function createTarget(): ConformanceTarget {
  return createReferenceTarget();
}
