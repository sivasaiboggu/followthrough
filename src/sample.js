// One-click sample meeting: a real-feeling product standup, written to
// exercise the whole flow — decisions, dated actions, an action with no
// owner, actions with no date, and open questions. The meeting date is
// fixed (Friday 20 Nov 2026) so "by Friday" and "EOD tomorrow" resolve
// the same way every time.

export const SAMPLE_MEETING = {
  title: 'Product standup — onboarding flow',
  date: '2026-11-20',
  transcript: [
    'Priya 09:02: Morning, everyone. Quick standup — onboarding flow first. We decided yesterday to keep the old pricing page until the new one is reviewed, so nothing changes there this week.',
    'Arjun 09:03: The login timeout fix is in review. I\'ll ship it by EOD tomorrow once Meera signs off on the error copy.',
    'Meera 09:04: I\'ll have the onboarding flow spec ready by Friday, and I\'ll send the new empty-state mockups to Arjun by Monday.',
    'Dan 09:05: Staging build is still failing on the image step. Can someone check why the staging build is failing?',
    'Priya 09:06: Dan, can you pick up the staging build today and tell us in the channel when it is green?',
    'Arjun 09:07: One question — do we know when the API keys rotate? I don\'t want the demo to break mid-call.',
    'Priya 09:08: Good catch. I\'ll ask the platform team about the key rotation by end of week.',
    'Meera 09:09: Decision on the trial button: let\'s go with the green button for the trial CTA. The blue one tested worse.',
    'Dan 09:10: I\'ll update the changelog once the fix ships.',
    'Priya 09:11: Arjun will send the investor update by 25 Nov. Keep it to one page.',
    'Arjun 09:12: Should the trial be 14 days or 30? Product needs an answer before the launch email goes out.',
    'Meera 09:13: We need to tell support about the new error message before the release goes out on Monday.',
    'Priya 09:14: I\'ll own the launch email. It goes out Tuesday morning.',
    'Dan 09:15: Action item: I will pair with Arjun on the flaky test after standup.',
    'Arjun 09:16: Meera, can you send the onboarding screenshots for the help article by Friday?',
    'Priya 09:17: That is everything. Same time tomorrow, and I will post the recap in the channel by noon.',
  ].join('\n'),
};
