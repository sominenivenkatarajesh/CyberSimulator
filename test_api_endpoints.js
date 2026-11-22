async function run() {
  const base = 'http://127.0.0.1:5000/api';
  const headers = {
    'Content-Type': 'application/json',
    'x-operator-username': 'rajesh'
  };

  console.log('--- 1. Testing GET /api/courses ---');
  let res = await fetch(`${base}/courses`, { headers });
  let data = await res.json();
  console.log('Success:', data.success, 'Courses count:', data.courses ? data.courses.length : 0);
  if (data.courses) {
    data.courses.forEach(c => console.log(`  - ${c.title} (${c.level}, ${c.chaptersCount} chapters, Progress: ${c.progressPercent}%)`));
  }

  console.log('\n--- 2. Testing GET /api/courses/malware-fundamentals ---');
  res = await fetch(`${base}/courses/malware-fundamentals`, { headers });
  data = await res.json();
  console.log('Success:', data.success, 'Title:', data.course ? data.course.title : 'null');
  if (data.course && data.course.chapters) {
    data.course.chapters.forEach(ch => {
      console.log(`  - ${ch.title} | Unlocked: ${ch.isUnlocked} | Status: ${ch.status} | Best Score: ${ch.bestScore || 0}`);
      console.log(`    Exercises: ${ch.exercises.length} (Answers stripped: ${ch.exercises[0]?.correctOption === undefined})`);
      console.log(`    Practical Qs: ${ch.practicalQuestions.length} (Answers stripped: ${ch.practicalQuestions[0]?.correctChoice === undefined})`);
    });
  }

  console.log('\n--- 3. Testing POST /api/chapters/ch1-what-is-malware/exercises/submit ---');
  res = await fetch(`${base}/chapters/ch1-what-is-malware/exercises/submit`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      exerciseAnswers: { 'ch1-ex1': 1, 'ch1-ex2': 1, 'ch1-ex3': 1, 'ch1-ex4': 2, 'ch1-ex5': 0 },
      practicalAnswers: { 'ch1-pq1': 1, 'ch1-pq2': 1 }
    })
  });
  data = await res.json();
  console.log('Success:', data.success, 'Passed:', data.passed, 'Combined Accuracy:', data.combinedAccuracy + '%', 'Total Correct:', `${data.totalCorrect}/${data.totalQuestions}`);

  console.log('\n--- 4. Testing POST /api/chapters/ch1-what-is-malware/simulation/complete ---');
  const now = Date.now();
  res = await fetch(`${base}/chapters/ch1-what-is-malware/simulation/complete`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      difficulty: 'medium',
      timeSeconds: 95,
      mistakes: 0,
      hintsUsed: 0,
      scenarioWon: true,
      actions: [
        { t: 5, action: 'ps', target: 'all', valid: true },
        { t: 15, action: 'scan', target: 'win-client-01', valid: true },
        { t: 30, action: 'kill', target: '3892', valid: true },
        { t: 45, action: 'block', target: '198.51.100.44', valid: true },
        { t: 60, action: 'quarantine', target: 'win-client-01:C:\\Users\\Finance\\Downloads\\invoice.pdf.exe', valid: true },
        { t: 90, action: 'report', target: 'soc-incident-881', valid: true }
      ]
    })
  });
  data = await res.json();
  console.log('Success:', data.success);
  if (data.result) {
    console.log(`  Score: ${data.result.finalScore}/1000 | Accuracy: ${data.result.accuracy}% | Time: ${data.result.timeSeconds}s`);
    console.log(`  Next Chapter Unlocked: ${data.result.nextChapterUnlocked ? data.result.nextChapterUnlocked.title : 'None'}`);
    console.log(`  Topic Scores:`, data.result.topicScores);
    console.log(`  Badges Earned:`, data.result.newlyEarnedBadges);
  }

  console.log('\n--- 5. Testing GET /api/leaderboard ---');
  res = await fetch(`${base}/leaderboard?course=malware-fundamentals&chapter=ch1-what-is-malware`, { headers });
  data = await res.json();
  console.log('Success:', data.success, 'Rankings count:', data.rankings ? data.rankings.length : 0);
  if (data.rankings && data.rankings.length > 0) {
    console.log('  Top rank:', data.rankings[0].username, 'Score:', data.rankings[0].score, 'Time:', data.rankings[0].timeFormatted);
  }

  console.log('\n--- 6. Testing GET /api/me/rank ---');
  res = await fetch(`${base}/me/rank?course=malware-fundamentals&chapter=ch1-what-is-malware`, { headers });
  data = await res.json();
  console.log('Success:', data.success, 'Username:', data.username, 'Rank:', data.rank, 'Percentile:', data.percentileLabel);

  console.log('\n--- 7. Testing GET /api/me/progress ---');
  res = await fetch(`${base}/me/progress`, { headers });
  data = await res.json();
  console.log('Success:', data.success, 'Completed chapters:', data.completedChaptersCount, 'Total score:', data.totalScore);
}

run().catch(console.error);
