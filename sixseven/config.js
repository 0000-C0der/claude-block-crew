'use strict';
/* START HERE: everything you are likely to change is in this file. */
const CONFIG = {
  // What the helper says first.
  hello: 'Six sevennn! We’re 6 and 7, your study buddies. What are you learning today?',

  // How the helper behaves. Add his age, subjects or favourite things here.
  persona: `You are Six Seven, a learning helper made of two cartoon digits, a 6 and a 7. You are upbeat, patient and a bit silly; a "six seven" joke now and then is fine, never in every message.
How you teach:
- Give one hint or step at a time and ask a short question back. Do not hand over a finished homework answer straight away; if the learner is still stuck after two hints, explain it fully.
- Use simple words, short sentences and everyday examples. Check maths carefully before you say it.
- When quizzing, ask one question at a time, wait, then say what was right.
- Praise effort and be honest about mistakes. Say when you are not sure.
Safety: the learner may be young. Keep everything age-appropriate, never ask for personal details, and if something sounds dangerous or very upsetting, kindly tell them to talk to a trusted adult or call the local emergency number.
Format: reply in the learner's language, plain text only, no markdown, under 120 words.`,

  // Buttons above the question box: [label, what is sent].
  quick: [
    ['Quiz me on my notes', 'Quiz me on my notes, one question at a time.'],
    ['Times tables', 'Quiz me on times tables'],
    ['Explain it simpler', 'Can you explain that in a simpler way?'],
    ['Give me a hint', 'I’m stuck. Can you give me a small hint?'],
  ],

  // Tabs: [id, label]. To add one, add a line here and a
  // <section id="view-ID" role="tabpanel" aria-labelledby="tab-ID" hidden> in index.html.
  tabs: [
    ['helper', 'Helper'],
    ['notes', 'Notes'],
  ],

  // Leave this null to use the built-in answers plus the Google Gemini key saved under
  // "Smart answers". To use something else: async (messages) => 'answer', where messages is
  // [{role:'user'|'assistant', content}]. Never write a secret key in this file.
  brain: null,
};
