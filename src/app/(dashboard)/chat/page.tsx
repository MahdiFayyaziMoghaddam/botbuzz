"use client";
import GetStarted from "@/components/dashboard/GetStarted";
import Loading from "../loading";
import { useAppStore } from "@/contexts/DashboardContext";

export default function Chat() {
	const isCompleting = useAppStore((s) => s.isCompleting);
	return <>{isCompleting === "COMPLETING" ? <Loading /> : <GetStarted />}</>;
}
