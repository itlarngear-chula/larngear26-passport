"use client";

import type { WrapSlideRegistry } from "@/components/wrap/viewer/types";
import { BadgesSlide } from "./slides/BadgesSlide";
import { CampIntroSlide } from "./slides/CampIntroSlide";
import { ClosingSlide } from "./slides/ClosingSlide";
import { CoverSlide } from "./slides/CoverSlide";
import { GameScoreSlide } from "./slides/GameScoreSlide";
import { HouseMessagesSlide } from "./slides/HouseMessagesSlide";
import { LeaderboardSlide } from "./slides/LeaderboardSlide";
import { MemoriesSlide } from "./slides/MemoriesSlide";
import { PassportSlide } from "./slides/PassportSlide";
import { ShareCardSlide } from "./slides/ShareCardSlide";
import { StaffLetterSlide } from "./slides/StaffLetterSlide";

/**
 * Maps every Wrap slide type to its "Larngear Wrap 26" slide component,
 * including the camper's own passport (`my_passport`) and the keepsake card
 * (`share_card`), which the /wrap page adds in the browser.
 */
export const WRAP_SLIDE_REGISTRY: WrapSlideRegistry = {
  cover: CoverSlide,
  camp_intro: CampIntroSlide,
  badges: BadgesSlide,
  my_passport: PassportSlide,
  game_score: GameScoreSlide,
  leaderboard: LeaderboardSlide,
  memories: MemoriesSlide,
  house_messages: HouseMessagesSlide,
  staff_letter: StaffLetterSlide,
  closing: ClosingSlide,
  share_card: ShareCardSlide,
};
