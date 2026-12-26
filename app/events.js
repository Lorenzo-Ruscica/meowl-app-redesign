import { bindNavigation } from "./event-handlers/navigation.js";
import { bindShop } from "./event-handlers/shop.js";
import { bindGamesAndStreak } from "./event-handlers/games-and-streak.js";
import { bindLeaderboard } from "./event-handlers/leaderboard.js";
import { bindProfileSettings } from "./event-handlers/profile-settings.js";
import { bindFriendsAndCategories } from "./event-handlers/friends-and-categories.js";
import { bindDuelsAndChat } from "./event-handlers/duels-and-chat.js";
import { bindAccount } from "./event-handlers/account.js";
import { bindAuth } from "./event-handlers/auth.js";
import { createConfirmations } from "./event-handlers/confirmations.js";

// Bind domains in the same order as the original event entrypoint.
export function createEvents(appRuntime, appServices) {
  function bindUIEvents() {
    const confirmations=createConfirmations(appRuntime,appServices);
    bindNavigation(appRuntime, appServices);
    bindShop(appRuntime, appServices);
    bindGamesAndStreak(appRuntime, appServices);
    bindLeaderboard(appRuntime, appServices);
    bindProfileSettings(appRuntime, appServices, confirmations);
    bindFriendsAndCategories(appRuntime, appServices);
    bindDuelsAndChat(appRuntime, appServices);
    bindAccount(appRuntime, appServices, confirmations);
    bindAuth(appRuntime, appServices);
  }
  return {bindUIEvents};
}
