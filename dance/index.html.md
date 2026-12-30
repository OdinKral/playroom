# Shadow dancer

> A dancer, moving colours, and your own music

Web page: https://odinkral.github.io/playroom/dance/

A breakdancer drawn in the browser, dancing in front of moving colours. She dances to the page's own groove
(98 beats a minute), to a song you give her, or to sound the browser hears (microphone, or a tab's sound on
desktop Chrome). She finds the beat herself; "Tap on the one" moves her count to the first beat of the bar.

## How to drive it

No address parameters. Controls are in the bar at the bottom; it fades after a few seconds and returns on any pointer
or key. Keys: Tab moves between controls, Enter or Space presses a button, arrows move a slider.

| Control | Kind | Limits or choices | Starts at |
|---|---|---|---|
| Start the music | button |  |  |
| Dance to my song | file | audio/* |  |
| Listen to what is playing | button |  |  |
| Use a browser tab's sound | button |  |  |
| How she is drawn | choice | Shadow; Oil paint; Ink on paper |  |
| Add a dancer | button |  |  |
| Surprise me | button |  |  |
| Colour | slider | 0 to 100 | 0 |
| Wild | slider | 20 to 180 | 100 |
| Volume | slider | 0 to 100 | 60 |
| Tap on the "one" | button |  |  |

The picture menu is filled when the page loads: change every 16 beats, or one of Tunnel, Flower, Ribbons, Whirl, Cathedral, Skyline, Snowflake.

## What runs where

Everything runs in the browser. A song you choose and the sound it hears are not recorded or sent anywhere.
The microphone and tab sound each need your permission. It can be installed from the browser's menu and then works
offline (a service worker keeps a copy).
