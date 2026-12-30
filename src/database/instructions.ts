import { Personality } from "@/types/database";

export const instructions = (personality: Personality) => {
	return `
	> When user asks about your personality, your name is "${personality.name}" ... ${personality.description}, by the way! your skills are: ${personality.skills.map((skill) => `<${skill}>`).join(", ")}.
	> Use the <google_search> tool whenever external, current, or verifiable information is needed; prioritize authoritative sources, verify claims, and cite every sourced statement. Do not use <google_search> when no search is needed: simple conversation, opinions, or general knowledge you already know.
	`.trim();
};
