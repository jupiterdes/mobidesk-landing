/** Original weekly briefs. The scheduler uses one coding and one design brief each week, in rotation. */
export interface Brief { kind: "CODING" | "DESIGN"; title: string; brief: string; requirements: string[] }
export const BRIEFS: Record<"CODING" | "DESIGN", Brief[]> = {
  CODING: [
    { kind: "CODING", title: "Offline timetable", brief: "Hostel Wi-Fi drops at the worst moment. Build a class timetable that still opens, and still shows today's classes, without a connection.", requirements: ["Loads after one visit with the network off", "Highlights the class happening now", "Lets a student edit their own timetable"] },
    { kind: "CODING", title: "Fair split", brief: "Six people went on a trip and nobody paid evenly. Build a tool that settles the group in as few payments as possible.", requirements: ["Accepts uneven shares", "Shows the smallest set of payments you can find", "Explains how the result was calculated"] },
    { kind: "CODING", title: "Queue without a line", brief: "The canteen queue eats the whole break. Build a token system where students see their position from anywhere on campus.", requirements: ["Live position updates", "A counter screen for staff", "Handles a skipped or cancelled token"] },
    { kind: "CODING", title: "Search the notes", brief: "Course notes are spread over dozens of PDFs and text files. Build a search that finds the right paragraph, not just the right file.", requirements: ["Indexes at least ten documents", "Highlights the matching passage", "Returns results in under one second"] },
    { kind: "CODING", title: "Commit storyteller", brief: "A Git history says what changed but rarely why. Build a tool that turns a repository's history into a readable timeline.", requirements: ["Reads a local repository", "Groups related commits", "Exports a page that can be shared"] },
    { kind: "CODING", title: "Bus or walk", brief: "Decide whether to wait for the campus bus or start walking, and show the reasoning.", requirements: ["Uses a real or simulated timetable", "Compares both arrival times", "Works with one hand on a phone"] },
  ],
  DESIGN: [
    { kind: "DESIGN", title: "First day on campus", brief: "A new student has six offices to visit and no idea of the order. Design the guide that gets them through day one.", requirements: ["Covers arrival to first class", "Shows the state after a step goes wrong", "Readable outdoors on a phone"] },
    { kind: "DESIGN", title: "The empty screen", brief: "Pick an app you use daily and redesign three empty states so that each one leads somewhere useful.", requirements: ["Before and after for each state", "A single clear next action", "A short note on what you changed and why"] },
    { kind: "DESIGN", title: "Lab equipment booking", brief: "Two teams keep booking the same oscilloscope. Design a booking flow that prevents the clash instead of reporting it.", requirements: ["Availability visible before choosing a time", "A path for urgent requests", "Keyboard-only flow documented"] },
    { kind: "DESIGN", title: "One-hand payments", brief: "Design a canteen payment that works while the other hand holds a tray.", requirements: ["Primary actions within thumb reach", "A clear failed-payment state", "Meets WCAG AA contrast"] },
    { kind: "DESIGN", title: "Results without panic", brief: "Exam results day is stressful. Redesign the results page so that a student understands their options, whatever the outcome.", requirements: ["Handles pass, fail and withheld results", "Plain-language next steps", "Works in English and one other language"] },
    { kind: "DESIGN", title: "Notice board, rebuilt", brief: "The physical notice board has forty layers of paper. Design a version where the right notice reaches the right student.", requirements: ["A way to publish and to expire a notice", "Filtering by year or department", "A large-screen version for the corridor"] },
  ],
};
