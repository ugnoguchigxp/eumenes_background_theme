/** The works that are heard, by the names that ../sound.ts goes by. */
import { carobForGrandchildren } from "./carob-for-grandchildren";
import { checkForNoCompany } from "./check-for-no-company";
import { cleverHans } from "./clever-hans";
import { coffeeRefills } from "./coffee-refills";
import { eightBarrels } from "./eight-barrels";
import { fiveFeebleBlasts } from "./five-feeble-blasts";
import { fourthLaunch } from "./fourth-launch";
import { gameBoyAndProteins } from "./game-boy-and-proteins";
import { hairyPatients } from "./hairy-patients";
import { helenAnswers } from "./helen-answers";
import { hungUpOnThePope } from "./hung-up-on-the-pope";
import { momotaro } from "./momotaro";
import { notInHeaven } from "./not-in-heaven";
import { onOneFoot } from "./on-one-foot";
import { onlyTheName } from "./only-the-name";
import { pretendingToBeHuman } from "./pretending-to-be-human";
import type { Score } from "./score";
import { sugarWater } from "./sugar-water";
import { tenMinuteMeeting } from "./ten-minute-meeting";
import { teslaAtSunset } from "./tesla-at-sunset";
import { theBedThatCannotMove } from "./the-bed-that-cannot-move";
import { theColdStove } from "./the-cold-stove";
import { theFluffRobot } from "./the-fluff-robot";
import { thorTheBride } from "./thor-the-bride";
import { threeCaskets } from "./three-caskets";
import { whoRemembersTheSpeed } from "./who-remembers-the-speed";

export const scores: Readonly<Record<string, Score>> = {
	momotaro,
	"carob-for-grandchildren": carobForGrandchildren,
	"check-for-no-company": checkForNoCompany,
	"clever-hans": cleverHans,
	"coffee-refills": coffeeRefills,
	"eight-barrels": eightBarrels,
	"five-feeble-blasts": fiveFeebleBlasts,
	"fourth-launch": fourthLaunch,
	"game-boy-and-proteins": gameBoyAndProteins,
	"hairy-patients": hairyPatients,
	"helen-answers": helenAnswers,
	"hung-up-on-the-pope": hungUpOnThePope,
	"not-in-heaven": notInHeaven,
	"on-one-foot": onOneFoot,
	"only-the-name": onlyTheName,
	"pretending-to-be-human": pretendingToBeHuman,
	"sugar-water": sugarWater,
	"ten-minute-meeting": tenMinuteMeeting,
	"tesla-at-sunset": teslaAtSunset,
	"the-bed-that-cannot-move": theBedThatCannotMove,
	"the-cold-stove": theColdStove,
	"the-fluff-robot": theFluffRobot,
	"thor-the-bride": thorTheBride,
	"three-caskets": threeCaskets,
	"who-remembers-the-speed": whoRemembersTheSpeed,
};
