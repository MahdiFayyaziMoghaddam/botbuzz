"use client";

import { useAppStore } from "@/contexts/DashboardContext";
import CharacterCard from "./CharacterCard";

export default function Personalities() {
	const personalities = useAppStore((s) => s.personalities);
	return (
		<>
			{personalities.map(({ id, image, name, description, skills }) => (
				<CharacterCard key={id} id={id} imgSrc={image || ""} title={name} description={description} skills={skills} />
			))}
		</>
	);
}
