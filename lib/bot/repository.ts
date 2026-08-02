import { ConfiguredBotProvider } from "./provider.ts";

const provider = new ConfiguredBotProvider();

export const botRepository = {
  respond: (question: string) => provider.respond(question),
};
