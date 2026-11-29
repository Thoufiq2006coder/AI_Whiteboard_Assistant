import { expect, test } from '@playwright/test';

const notes = {
  title: 'Scroll layout check',
  equations: Array.from({ length: 10 }, (_, index) => ({
    content: `x_${index} = A\\cos(\\omega t + \\phi)`,
    confidence: 'High',
    is_confirmed: true,
  })),
  key_terms: Array.from({ length: 24 }, (_, index) => ({
    term: `Term ${index + 1}`,
    definition: 'A longer definition used to ensure the notes panel has content extending beyond the viewport.',
    confidence: 'Medium',
    is_confirmed: false,
  })),
  diagram_notes: [],
  other_notes: [],
  overall_legibility: 'High',
  unreadable_regions: [],
  suggested_questions: [],
};

const chat = Array.from({ length: 24 }, (_, index) => ({
  role: index % 2 === 0 ? 'user' : 'assistant',
  content: `Message ${index + 1}: this deliberately long conversation entry provides enough text to exercise scrolling in the Q&A message list at each viewport size.`,
}));

const sizes = [
  { name: '1280x720', width: 1280, height: 720 },
  { name: '1366x768', width: 1366, height: 768 },
  { name: '1920x1080', width: 1920, height: 1080 },
];

type ScreenName = 'Notes' | 'Q&A' | 'Upload' | 'About';

async function openScreen(page: import('@playwright/test').Page, screen: ScreenName) {
  await page.route('**/api/health', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, key_configured: true }),
    })
  );
  await page.addInitScript(
    ({ storedNotes, storedChat }) => {
      if (storedNotes) localStorage.setItem('bw_notes_v1', JSON.stringify(storedNotes));
      else localStorage.removeItem('bw_notes_v1');
      localStorage.setItem('bw_chat_v1', JSON.stringify(storedChat));
    },
    {
      storedNotes: screen === 'Notes' || screen === 'Q&A' ? notes : null,
      storedChat: screen === 'Q&A' ? chat : [],
    }
  );
  await page.goto('/');

  if (screen === 'Q&A' || screen === 'Notes') {
    if (screen === 'Q&A') {
      await page.getByRole('button', { name: 'Continue to Q&A →' }).click();
      await expect(page.getByTestId('chat-message-list')).toBeVisible();
    } else {
      await expect(page.getByTestId('notes-scroll-area')).toBeVisible();
    }
  } else if (screen === 'About') {
    await page.getByRole('button', { name: 'About' }).click();
    await expect(page.getByText('About BoardWise AI')).toBeVisible();
  } else {
    await expect(page.getByText('Upload Whiteboard Image')).toBeVisible();
  }
}

async function assertLayout(page: import('@playwright/test').Page, expectedScroller: string) {
  const metrics = await page.evaluate((testId) => {
    const scrollArea = document.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
    const layoutScrollAreas = [...document.querySelectorAll<HTMLElement>(
      '[data-testid="notes-scroll-area"], [data-testid="chat-message-list"], [data-testid="screen-scroll-area"]'
    )]
      .filter((element) => ['auto', 'scroll'].includes(getComputedStyle(element).overflowY))
      .map((element) => element.dataset.testid);
    const scrollables = [...document.querySelectorAll<HTMLElement>('*')]
      .filter((element) => {
        const overflowY = getComputedStyle(element).overflowY;
        return !element.matches('input, textarea, select') &&
          ['auto', 'scroll'].includes(overflowY) &&
          element.scrollHeight > element.clientHeight;
      })
      .map((element) => ({
        testId: element.dataset.testid ?? '',
        classes: typeof element.className === 'string' ? element.className : '',
        scrollHeight: element.scrollHeight,
        clientHeight: element.clientHeight,
      }));
    return {
      viewport: [innerWidth, innerHeight],
      document: {
        html: [document.documentElement.scrollHeight, document.documentElement.clientHeight],
        body: [document.body.scrollHeight, document.body.clientHeight],
      },
      horizontal: [document.documentElement.scrollWidth, document.documentElement.clientWidth],
      layoutScrollAreas,
      scrollArea: scrollArea ? {
        testId: scrollArea.dataset.testid,
        overflowY: getComputedStyle(scrollArea).overflowY,
        scrollHeight: scrollArea.scrollHeight,
        clientHeight: scrollArea.clientHeight,
      } : null,
      scrollables,
    };
  }, expectedScroller);

  console.log(`layout ${JSON.stringify(metrics)}`);
  expect(metrics.document.html[0]).toBeLessThanOrEqual(metrics.viewport[1]);
  expect(metrics.horizontal[0]).toBeLessThanOrEqual(metrics.horizontal[1]);
  expect(metrics.layoutScrollAreas).toHaveLength(1);
  expect(metrics.layoutScrollAreas[0]).toBe(expectedScroller);
  expect(metrics.scrollArea?.testId).toBe(expectedScroller);
  expect(metrics.scrollArea?.overflowY).toBe('auto');
  expect(metrics.scrollables.length).toBe(metrics.scrollArea!.scrollHeight > metrics.scrollArea!.clientHeight ? 1 : 0);
  if (metrics.scrollables.length) {
    expect(metrics.scrollables[0].testId).toBe(expectedScroller);
  }
}

for (const size of sizes) {
  for (const screen of ['Notes', 'Q&A', 'Upload', 'About'] as const) {
    test(`${screen} has one bounded scroll area at ${size.name}`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height });
      await openScreen(page, screen);
      await assertLayout(page, screen === 'Notes' ? 'notes-scroll-area' : screen === 'Q&A' ? 'chat-message-list' : 'screen-scroll-area');
    });
  }
}

for (const screen of ['Notes', 'Q&A', 'Upload'] as const) {
  test(`${screen} stays bounded at 125% zoom`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openScreen(page, screen);
    await page.evaluate(() => {
      document.documentElement.style.zoom = '125%';
    });
    await assertLayout(page, screen === 'Notes' ? 'notes-scroll-area' : screen === 'Q&A' ? 'chat-message-list' : 'screen-scroll-area');
  });

  test(`${screen} has no horizontal scrolling at 390px`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openScreen(page, screen);
    await assertLayout(page, screen === 'Notes' ? 'notes-scroll-area' : screen === 'Q&A' ? 'chat-message-list' : 'screen-scroll-area');
  });
}
