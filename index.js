// Libraries
import { readFileSync } from "node:fs";
import { Cron } from "croner";
import { iterateFeedUrls } from "./utils/check_feeds.js";
import { checkBlog } from "./utils/check_guild_blog.js";
import { startExpirationCheck } from "./utils/expire_messages.js";
import { client } from "./utils/utils.js";
import { Heartbeat } from "./utils/heartbeat.js";
const heart = new Heartbeat();

// Ensure jobs only initialize once per Node process
global.jobsInitialized = global.jobsInitialized || false;

//Ok, let's kick it off...
client.once("clientReady", () => {
    if (global.jobsInitialized) return;
    global.jobsInitialized = true;

    // Set status once the bot is online
    client.user.setActivity("Listening to: the wind...", { type: 2 });

    //Start the heartbeat
    if (process.env.heart_type === 'push') {
        heart.startPushing();
    } else if (process.env.heart_type === 'socket') {
        heart.startSocket();
    }

    const jobOptions = {
        protect: true, // skip a run if the previous one is still going
        catch: (err) => console.error("Scheduled job failed:", err),
    };

    // Set the job schedule and content
    new Cron("01 01 */2 * * *", jobOptions, () => {
        const feedUrls = JSON.parse(readFileSync("./data/feedUrls.json"));
        return iterateFeedUrls(feedUrls, client);
    });

    if (process.env.allow_expiry === "True") {
        console.log(`Enabling expiry. Messages expire after ${process.env.expiry_days} days.`);
        new Cron("01 15 05 * * *", jobOptions, () => startExpirationCheck(client));
    }

    if (process.env.check_blog === "True") {
        console.log(`Enabling guild blog checking!`);
        new Cron("01 */15 * * * *", jobOptions, () => {
            const guildBlog = JSON.parse(readFileSync("./data/guildBlog.json"));
            return checkBlog(guildBlog, client);
        });
    }
});

client.login(process.env.BOT_TOKEN);
