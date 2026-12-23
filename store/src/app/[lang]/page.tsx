import { Anatomy } from "@/sections/Anatomy";
import { Arrivals } from "@/sections/Arrivals";
import { DropTeaser } from "@/sections/DropTeaser";
import { Hero } from "@/sections/Hero";
import { Instant } from "@/sections/Instant";
import { Lines } from "@/sections/Lines";
import { Lineup } from "@/sections/Lineup";
import { StoryTeaser } from "@/sections/StoryTeaser";
import { Weigh } from "@/sections/Weigh";
import { ActRail } from "@/components/ActRail";
export default function Home() {
  return (<><Hero /><Instant /><Anatomy /><Lines /><Arrivals /><Lineup /><DropTeaser /><Weigh /><StoryTeaser /><ActRail /></>);
}
