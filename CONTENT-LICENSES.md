# Sample material: sources and terms

The code in this repository is released under the [MIT License](LICENSE). The sample material is listed here because its audio and video come from NASA and are **not** covered by that license.

| Pack | Source | What is included |
| --- | --- | --- |
| `library/nasa-soft-skills-for-tough-missions` | NASA podcast *Small Steps, Giant Leaps*, episode 173, "Soft Skills for Tough Missions" ([episode page](https://www.nasa.gov/podcasts/small-steps-giant-leaps/small-steps-giant-leaps-episode-173-soft-skills-for-tough-missions/)) | The full episode, re-encoded to mono 64 kbps MP3 |
| `library/nasa-ai-at-nasa` | NASA podcast *Houston We Have a Podcast*, episode 424, "AI at NASA" ([episode page](https://www.nasa.gov/podcasts/nasa-podcasts/ai-at-nasa/)) | The full episode, re-encoded to mono 64 kbps MP3 |
| `extensive/nasa-space-food-scientist` | NASA video *Surprisingly STEM: Space Food Scientist* (NASA Image and Video Library, `SS_SpaceFoodScientist_Final_Social`) | The full video, re-encoded to 540p |
| `extensive/nasa-astronaut-fitness-trainer` | NASA video *Surprisingly STEM: Astronaut Fitness Trainer* (NASA Image and Video Library, `SurprisinglySTEM_Fitness Trainer_Social_jsc2024m000091`) | The full video, re-encoded to 540p |

## Terms

- NASA material is generally not subject to copyright in the United States and may be used for educational and informational purposes. See NASA's [Images and Media Usage Guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/). Credit: NASA.
- This project is not affiliated with NASA, and the use of this material does not imply NASA's endorsement of the project.
- The recordings show or carry the voices of identifiable people. They are included for language study only; do not reuse them in a way that suggests those people endorse a product.
- NASA productions can contain music or footage licensed from others. If you hold rights in any part of this material and want it removed, open an issue and it will be taken out.

## What was made for this project

- **Word timings** (`words.js`) were produced by automatic speech recognition (AssemblyAI). For the two podcasts, the runs of words that agree with NASA's published transcript are recorded in the same file; everything else is the automatic transcript and may contain errors.
- **Chapters, listening notes, glossaries, vocabulary notes and section guides** were written for this project and are released under the MIT License.
- **Speaking scenarios** (`scenarios/`) are original and released under the MIT License.

The media files themselves are not stored in git. The packaged app contains them, and `tools/fetch_media.sh` downloads them for a source build.
