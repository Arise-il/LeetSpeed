-- Supply the original practice and race passages once, without changing
-- the difficulty or ownership of an existing English passage.
INSERT INTO "Paragraph" ("difficulty", "text", "language")
SELECT passage.level::"Difficulty", passage.body, 'en'
FROM (VALUES
    ('EASY', 'The sun rose over the hills as we made our way to the wide sea. We took our bag of food and sat on the sand. The waves were soft and the air was warm.'),
    ('EASY', 'We met at the park after school and sat under a tall green tree. We told jokes, shared our lunch, and made plans for a fun trip to the lake next week.'),
    ('EASY', 'Each day is a new chance to learn and grow. Take your time, do your best, and help those who need you. A small act of care can make a very big change.'),
    ('MEDIUM', 'At 8 in the morning, our team meets to plan the day, review the notes, and set clear goals. We split the work into small tasks, test each change, and share what we learn. If a bug appears, we write down the steps, check the logs, and ask for help before we move on to the next task with a clear plan.'),
    ('MEDIUM', 'During a 30 minute break, we walk through the old town, buy fresh bread, and stop for a cup of mint tea. We talk about our plans, share ideas, and enjoy the fresh air. When it is time to go back to class, we take a short path past the market and reach the school with time to spare to meet our tutor.'),
    ('MEDIUM', 'Our club has 4 goals: help new members, build useful skills, share good ideas, and make each event fun. We meet once a week to plan our work and check our progress. Each person can suggest a task, lead a tiny group, or help a friend who needs more time to learn a new skill at a pace that suits them.'),
    ('HARD', 'Reliable synchronization across distributed applications requires careful coordination, authentication, and consistent observation. During a controlled experiment, engineers compare 12 independent measurements, inspect the request/response sequence, and calculate the difference between expected and observed behavior. If an unexpected interruption occurs, the team preserves diagnostic information, investigates configuration inconsistencies, and documents each corrective action. The final report explains the limitations of the experiment and proposes improvements for future software deployments.'),
    ('HARD', 'Performance optimization begins with comprehensive measurements rather than assumptions about computational efficiency. A developer records 24 observations, compares throughput against latency, and investigates unexpected variations in resource consumption. The team evaluates alternative implementations, identifies unnecessary allocations, and examines the interaction between asynchronous operations and persistent connections. Each adjustment is tested independently; the results are documented in a central and detailed report, including the percentage improvement and the remaining limitations.'),
    ('HARD', 'Secure infrastructure depends on authorization, configuration management, and reliable communication between independent services. Before deployment, administrators inspect 5 components, verify the request/response sequence, and confirm that each environment uses appropriate credentials. Unexpected authentication failures are investigated systematically, with particular attention to expiration timestamps and synchronization errors. The team records the circumstances, evaluates potential consequences, and prepares a comprehensive recovery procedure that minimizes disruption to all remote users.')
) AS passage(level, body)
WHERE NOT EXISTS (
    SELECT 1 FROM "Paragraph" AS existing
    WHERE existing."language" = 'en' AND existing."text" = passage.body
);
