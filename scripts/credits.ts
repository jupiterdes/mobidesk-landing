import { writeFileSync } from "node:fs";
import { creditsMarkdown } from "../shared/credits";

writeFileSync("CREDITS.md", creditsMarkdown());
