# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: video-effect-smoke.spec.ts >> mp4 stays lazy and downloads a playable video
- Location: e2e/video-effect-smoke.spec.ts:106:3

# Error details

```
Test timeout of 45000ms exceeded.
```

```
Error: page.waitForEvent: Test timeout of 45000ms exceeded.
=========================== logs ===========================
waiting for event "download"
============================================================
```

# Page snapshot

```yaml
- generic [ref=e3]:
    - generic [ref=e4]:
        - generic [ref=e5]: Your creation
        - navigation "Creation actions" [ref=e6]:
            - button "Generate" [ref=e7] [cursor=pointer]
            - button "Save" [ref=e8] [cursor=pointer]
            - button "Saved" [ref=e9] [cursor=pointer]
            - button "Export" [expanded] [ref=e11] [cursor=pointer]
            - dialog [ref=e15]:
                - generic [ref=e16]:
                    - heading "Export creation" [level=2] [ref=e17]
                    - button "Close" [active] [ref=e18] [cursor=pointer]
                - generic [ref=e19]:
                    - text: Format
                    - combobox "Format" [ref=e20]:
                        - option "SVG — vector"
                        - option "PNG — image"
                        - option "WebP — image"
                        - option "Animated SVG"
                        - option "WebM — video"
                        - option "MP4 — pixel motion · 1080p · 30 fps" [disabled] [selected]
                        - option "PDF — print"
                        - option "Project file — editable"
                - paragraph [ref=e21]: 1920 × 1080 px · 30 fps · H.264
                - paragraph [ref=e22]: Enable the required motion and use a browser with video encoding support.
                - button "Download MP4" [disabled] [ref=e23] [cursor=pointer]
                - generic [ref=e24]:
                    - generic [ref=e25]:
                        - button "Copy SVG" [ref=e26] [cursor=pointer]
                        - button "Copy link" [ref=e27] [cursor=pointer]
                    - button "Open project file…" [ref=e28] [cursor=pointer]
    - generic [ref=e31]:
        - main [ref=e32]:
            - img "Generated 1280 by 720 pattern with 14 elements" [ref=e34]
            - toolbar "Canvas controls" [ref=e82]:
                - button "Undo" [disabled] [ref=e83]
                - button "Redo" [disabled] [ref=e87]
                - button "Zoom out" [ref=e92] [cursor=pointer]
                - button "Reset zoom, currently 100%" [ref=e96] [cursor=pointer]: 100%
                - button "Zoom in" [ref=e97] [cursor=pointer]
            - generic [ref=e101]:
                - combobox "Preview context" [ref=e102]:
                    - option "Artwork" [selected]
                    - option "Hero with text"
                    - option "Social post"
                    - option "Repeating background"
                - button "Edit cells" [ref=e103] [cursor=pointer]
                - button "Pixel motion" [ref=e104] [cursor=pointer]
            - generic:
                - generic: 1280×720
                - generic: 14 blocks
                - generic: 4×4 grid
                - button "Copy seed effect-video" [ref=e105] [cursor=pointer]: effect-video
        - complementary "Pattern controls" [ref=e106]:
            - generic [ref=e107]:
                - generic [ref=e108]:
                    - generic [ref=e109]:
                        - generic [ref=e110]: Pattern Creator
                        - generic [ref=e111]: Generative SVG studio
                    - button "Switch to dark theme" [ref=e112] [cursor=pointer]
                - navigation "Create path" [ref=e116]:
                    - 'button "Look: Jump to looks" [ref=e118] [cursor=pointer]': Look
                    - generic [ref=e119]:
                        - generic [aria-hidden] [ref=e120]: →
                        - 'button "Generate: Jump to the seed action" [ref=e121] [cursor=pointer]': Generate
                    - generic [ref=e122]:
                        - generic [aria-hidden] [ref=e123]: →
                        - 'button "Export: Jump to formats" [ref=e124] [cursor=pointer]': Export
                    - generic [ref=e125]:
                        - generic [aria-hidden] [ref=e126]: ·
                        - 'button "Craft: Jump to craft" [ref=e127] [cursor=pointer]': Craft
                    - generic [ref=e128]:
                        - generic [aria-hidden] [ref=e129]: ·
                        - 'button "Motion: Jump to motion" [ref=e130] [cursor=pointer]': Motion
                    - generic [ref=e131]:
                        - generic [aria-hidden] [ref=e132]: ·
                        - 'button "More: Jump to advanced" [ref=e133] [cursor=pointer]': More
                - navigation "Workspace mode" [ref=e134]:
                    - button "Create" [ref=e135] [cursor=pointer]
                    - button "Assets" [ref=e136] [cursor=pointer]
                    - button "Palettes" [ref=e137] [cursor=pointer]
                    - button "Brand" [ref=e138] [cursor=pointer]
            - region [ref=e139]:
                - generic [ref=e140]:
                    - generic [ref=e141]:
                        - generic [ref=e142]: Pack
                        - group "Pack" [ref=e143]:
                            - button "Still" [pressed] [ref=e144] [cursor=pointer]
                            - button "Live" [ref=e145] [cursor=pointer]
                    - generic [ref=e146]:
                        - generic [ref=e147]: Appear
                        - group "Appear" [ref=e148]:
                            - button "Instant" [ref=e149] [cursor=pointer]
                            - button "Stagger" [pressed] [ref=e150] [cursor=pointer]
                - generic [ref=e151]:
                    - generic [ref=e152]: Look
                    - listbox "Look" [ref=e153]:
                        - option "Hero" [ref=e154] [cursor=pointer]
                        - option "Tile" [ref=e156] [cursor=pointer]
                        - option "Dawn" [ref=e158] [cursor=pointer]
                        - option "Neon" [ref=e160] [cursor=pointer]
                        - option "Sunset" [ref=e162] [cursor=pointer]
                        - option "Paper" [ref=e164] [cursor=pointer]
                    - button "All 12 looks" [ref=e166] [cursor=pointer]
                    - paragraph [ref=e167]: Pick a look for format, motion, and atmosphere — palette and seed stay yours.
                - button "Compare variants" [ref=e169] [cursor=pointer]
                - group [ref=e170]:
                    - generic "Keep when generating" [ref=e171]
                - region "Export" [ref=e172]:
                    - button "Export settings…" [ref=e173] [cursor=pointer]
                - group [ref=e174]:
                    - generic "Craft" [ref=e175] [cursor=pointer]
                    - generic [ref=e176]:
                        - button "Flat preview" [ref=e178] [cursor=pointer]
                        - generic [ref=e179]:
                            - generic [ref=e180]: Atmosphere
                            - group "Atmosphere" [ref=e181]:
                                - button "None" [pressed] [ref=e182] [cursor=pointer]
                                - button "Soft wash" [ref=e183] [cursor=pointer]
                                - button "Vignette" [ref=e184] [cursor=pointer]
                                - button "Glow" [ref=e185] [cursor=pointer]
                                - button "Sunset" [ref=e186] [cursor=pointer]
                            - generic [ref=e187]: Flat canvas — no overlay atmosphere.
                        - generic [ref=e188]:
                            - generic [ref=e189]: Material
                            - group "Material" [ref=e190]:
                                - button "None" [pressed] [ref=e191] [cursor=pointer]
                                - button "Paper" [ref=e192] [cursor=pointer]
                                - button "Noise" [ref=e193] [cursor=pointer]
                                - button "Grid" [ref=e194] [cursor=pointer]
                                - button "Dots" [ref=e195] [cursor=pointer]
                            - generic [ref=e196]: Flat canvas colour only.
                        - generic [ref=e197]:
                            - generic [ref=e198]: Frame
                            - group "Frame" [ref=e199]:
                                - button "None" [pressed] [ref=e200] [cursor=pointer]
                                - button "Vignette" [ref=e201] [cursor=pointer]
                                - button "Glow focus" [ref=e202] [cursor=pointer]
                                - button "Frame" [ref=e203] [cursor=pointer]
                            - generic [ref=e204]: No edge darkening or soft frame.
                        - generic [ref=e205]:
                            - generic [ref=e206]:
                                - generic [ref=e207]: Palette
                                - combobox "Palette" [ref=e208] [cursor=pointer]:
                                    - generic [ref=e209]: Monochrome
                                    - generic [aria-hidden] [ref=e210]: ▾
                                - textbox [aria-hidden] [ref=e211]: monochrome
                            - generic [ref=e212]:
                                - generic [ref=e213]:
                                    - generic [ref=e214]: Density
                                    - generic [ref=e215]: 70%
                                - group [ref=e216]:
                                    - slider "Density" [ref=e221]: '0.7'
                        - generic [ref=e222]:
                            - generic [ref=e223]: Remix
                            - group "Remix" [ref=e224]:
                                - button "Remix seed" [ref=e225] [cursor=pointer]
                                - button "Remix density" [ref=e226] [cursor=pointer]
                                - button "Remix patterns" [ref=e227] [cursor=pointer]
                                - button "Remix motion" [ref=e228] [cursor=pointer]
                        - generic [ref=e229]:
                            - generic [ref=e230]: Recent seeds
                            - listbox "Recent seeds" [ref=e231]:
                                - option "effect-v" [selected] [ref=e232] [cursor=pointer]
                        - generic [ref=e234] [cursor=pointer]:
                            - text: Import look…
                            - button "Import look pack JSON" [ref=e235]
            - generic [ref=e237]:
                - button "▾ Motion" [expanded] [ref=e238] [cursor=pointer]:
                    - generic [ref=e239]: ▾
                    - generic [ref=e240]: Motion
                - generic "Motion essentials" [ref=e242]:
                    - generic [ref=e243]:
                        - generic [ref=e244]: Entrance
                        - generic [ref=e245]:
                            - generic [ref=e246]: Recipe
                            - combobox "Recipe" [ref=e247] [cursor=pointer]:
                                - generic [ref=e248]: Cell fill
                                - generic [aria-hidden] [ref=e249]: ▾
                            - textbox [aria-hidden] [ref=e250]: cell-fill
                        - generic [ref=e251]:
                            - generic [ref=e252]:
                                - generic [ref=e253]: Reveal intensity
                                - 'button "Reveal intensity: more info" [ref=e254]': '?'
                            - generic [ref=e255]:
                                - group [ref=e256]:
                                    - slider "Reveal intensity" [ref=e261]: '0.65'
                                - spinbutton "Reveal intensity" [ref=e262]: '0.65'
                        - region "Entrance preview" [ref=e263]:
                            - generic [ref=e265]:
                                - button "Play entrance" [ref=e266] [cursor=pointer]
                                - button "Repeat entrance" [ref=e267] [cursor=pointer]
                                - group [ref=e268]:
                                    - generic "Automatic variants" [ref=e269]
                            - generic [ref=e270]:
                                - group [ref=e271]:
                                    - slider "Animation progress" [ref=e276]: '1'
                                - generic [ref=e277]: 100%
                    - generic [ref=e278]:
                        - generic [ref=e279]: Continuous motion
                        - generic [ref=e280] [cursor=pointer]:
                            - generic [ref=e281]: Keep moving
                            - checkbox "Keep moving" [ref=e282]
                            - checkbox [aria-hidden] [ref=e283]
                    - group [ref=e284]:
                        - generic "Transition preview" [ref=e285]
            - group [ref=e286]:
                - generic "Advanced controls" [ref=e287] [cursor=pointer]
            - region "Workspace" [ref=e288]:
                - generic [ref=e290]:
                    - button "Patterns" [ref=e291] [cursor=pointer]
                    - button "Browse saved creations" [ref=e292] [cursor=pointer]
            - generic [ref=e293]:
                - generic [ref=e294]:
                    - generic [ref=e295]: Space
                    - text: Play
                - generic [ref=e296]:
                    - generic [ref=e297]: R
                    - text: New seed
                - generic [ref=e298]:
                    - generic [ref=e299]: G
                    - text: Same seed
                - generic [ref=e300]:
                    - generic [ref=e301]: P
                    - text: Palette
                - generic [ref=e302]:
                    - generic [ref=e303]: E
                    - text: SVG
                - generic [ref=e304]:
                    - generic [ref=e305]: C
                    - text: Catalog
                - generic [ref=e306]:
                    - generic [ref=e307]: V
                    - text: Saved
                - generic [ref=e308]:
                    - generic [ref=e309]: '4'
                    - text: Brand
                - generic [ref=e310]:
                    - generic [ref=e311]: Ctrl+Z
                    - text: Undo
```

# Test source

```ts
  14  |   config.cellAnimation.staggerMs = 0;
  15  |   config.grid.cols = 2;
  16  |   config.grid.rows = 2;
  17  |   await page.addInitScript(
  18  |     (stored) => {
  19  |       localStorage.clear();
  20  |       localStorage.setItem('pattern-creator-onboarding:v1', 'done');
  21  |       localStorage.setItem('pattern-creator-config:v8', stored);
  22  |     },
  23  |     JSON.stringify(wrapConfig(config)),
  24  |   );
  25  |   await page.goto('/');
  26  |   await expect(page.locator('#main-content svg').first()).toBeVisible();
  27  |   await page.getByRole('button', { name: 'Export', exact: true }).click();
  28  | }
  29  | 
  30  | /** Probe actual browser resources; pause the second decoded frame after an encoder/recorder starts. */
  31  | async function holdVideoFrame(page: Page) {
  32  |   await page.evaluate(() => {
  33  |     const decode = HTMLImageElement.prototype.decode;
  34  |     const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src')!;
  35  |     const getContext = HTMLCanvasElement.prototype.getContext;
  36  |     const capture = HTMLCanvasElement.prototype.captureStream;
  37  |     const Encoder = window.VideoEncoder;
  38  |     const active = new Set<HTMLImageElement>();
  39  |     const canvases = new Set<HTMLCanvasElement>();
  40  |     const streams: MediaStream[] = [];
  41  |     const encoders: VideoEncoder[] = [];
  42  |     let count = 0;
  43  |     let resume!: () => void;
  44  |     const gate = new Promise<void>((resolve) => {
  45  |       resume = resolve;
  46  |     });
  47  |     HTMLImageElement.prototype.decode = function () {
  48  |       if (!this.src.startsWith('data:image/svg+xml')) return decode.call(this);
  49  |       active.add(this);
  50  |       count += 1;
  51  |       return count === 2 ? gate.then(() => decode.call(this)) : decode.call(this);
  52  |     };
  53  |     Object.defineProperty(HTMLImageElement.prototype, 'src', {
  54  |       ...src,
  55  |       set(value: string) {
  56  |         if (!value) active.delete(this);
  57  |         src.set!.call(this, value);
  58  |       },
  59  |     });
  60  |     HTMLCanvasElement.prototype.getContext = function (...args: Parameters<HTMLCanvasElement['getContext']>) {
  61  |       canvases.add(this);
  62  |       return getContext.apply(this, args);
  63  |     } as HTMLCanvasElement['getContext'];
  64  |     HTMLCanvasElement.prototype.captureStream = function (fps) {
  65  |       const stream = capture.call(this, fps);
  66  |       streams.push(stream);
  67  |       return stream;
  68  |     };
  69  |     window.VideoEncoder = class extends Encoder {
  70  |       constructor(init: VideoEncoderInit) {
  71  |         super(init);
  72  |         encoders.push(this);
  73  |       }
  74  |     };
  75  |     (window as unknown as { videoProbe: unknown }).videoProbe = {
  76  |       resume,
  77  |       state: () => ({
  78  |         count,
  79  |         active: active.size,
  80  |         canvasesReleased: [...canvases].every((canvas) => canvas.width === 0 && canvas.height === 0),
  81  |         tracksReleased: streams.every((stream) => stream.getTracks().every((track) => track.readyState === 'ended')),
  82  |         encodersReleased: encoders.every((encoder) => encoder.state === 'closed'),
  83  |       }),
  84  |     };
  85  |   });
  86  | }
  87  | async function probe(page: Page) {
  88  |   return page.evaluate(() =>
  89  |     (
  90  |       window as unknown as {
  91  |         videoProbe: {
  92  |           state: () => {
  93  |             count: number;
  94  |             active: number;
  95  |             canvasesReleased: boolean;
  96  |             tracksReleased: boolean;
  97  |             encodersReleased: boolean;
  98  |           };
  99  |         };
  100 |       }
  101 |     ).videoProbe.state(),
  102 |   );
  103 | }
  104 | 
  105 | for (const format of ['mp4', 'webm'] as const) {
  106 |   test(`${format} stays lazy and downloads a playable video`, async ({ page }, testInfo) => {
  107 |     const requests: string[] = [];
  108 |     page.on('request', (request) => {
  109 |       if (/\/(mp4|webm-effect|video-export-effect)-[\w-]+\.js/u.test(request.url())) requests.push(request.url());
  110 |     });
  111 |     await boot(page);
  112 |     await page.getByRole('combobox', { name: 'Format' }).selectOption(format);
  113 |     expect(requests).toEqual([]);
> 114 |     const pending = page.waitForEvent('download');
      |                          ^ Error: page.waitForEvent: Test timeout of 45000ms exceeded.
  115 |     await page.getByRole('button', { name: `Download ${format.toUpperCase()}`, exact: true }).click();
  116 |     const download = await pending;
  117 |     const filename = testInfo.outputPath(`video.${format}`);
  118 |     await download.saveAs(filename);
  119 |     expect(download.suggestedFilename()).toContain('effect-video');
  120 |     const input = new Input({ source: new BufferSource(await readFile(filename)), formats: ALL_FORMATS });
  121 |     try {
  122 |       const track = (await input.getPrimaryVideoTrack())!;
  123 |       expect(await input.computeDuration()).toBeGreaterThan(0.2);
  124 |       expect(await track.getCodec()).toBe(format === 'mp4' ? 'avc' : 'vp9');
  125 |       if (format === 'mp4') {
  126 |         expect(await track.getDisplayWidth()).toBe(1920);
  127 |         expect(await track.getDisplayHeight()).toBe(1080);
  128 |         expect((await track.computePacketStats()).packetCount).toBe(12);
  129 |       }
  130 |     } finally {
  131 |       input.dispose();
  132 |     }
  133 |     expect(requests.length).toBeGreaterThan(0);
  134 |     await expect(page.getByText('Video exported · 100%', { exact: true })).toBeVisible();
  135 |     await expect(page.getByRole('button', { name: 'Cancel', exact: true })).toHaveCount(0);
  136 |   });
  137 |   test(`${format} cancellation closes native resources and allows a new export`, async ({ page }) => {
  138 |     const downloads: string[] = [];
  139 |     page.on('download', (download) => downloads.push(download.suggestedFilename()));
  140 |     await boot(page);
  141 |     await page.getByRole('combobox', { name: 'Format' }).selectOption(format);
  142 |     await holdVideoFrame(page);
  143 |     await page.getByRole('button', { name: `Download ${format.toUpperCase()}`, exact: true }).click();
  144 |     await expect.poll(async () => (await probe(page)).count).toBe(2);
  145 |     // Ownership belongs to the hook, so closing/reopening the popover keeps Cancel available.
  146 |     await page.keyboard.press('Escape');
  147 |     await page.getByRole('button', { name: 'Export', exact: true }).click();
  148 |     await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  149 |     await expect(
  150 |       page.getByRole('dialog', { name: 'Export creation' }).getByText('Video export cancelled.', { exact: true }),
  151 |     ).toBeVisible();
  152 |     await expect
  153 |       .poll(() => probe(page))
  154 |       .toMatchObject({ active: 0, canvasesReleased: true, tracksReleased: true, encodersReleased: true });
  155 |     expect(downloads).toEqual([]);
  156 |     await page.evaluate(() => (window as unknown as { videoProbe: { resume: () => void } }).videoProbe.resume());
  157 |     const pending = page.waitForEvent('download');
  158 |     await page.getByRole('button', { name: `Download ${format.toUpperCase()}`, exact: true }).click();
  159 |     await pending;
  160 |     expect(downloads).toHaveLength(1);
  161 |     await expect(page.getByText('Video exported · 100%', { exact: true })).toBeVisible();
  162 |   });
  163 | }
  164 | 
  165 | test('cancelling a pending MP4 import cannot start an encoder or download later', async ({ page }) => {
  166 |   let release!: () => void;
  167 |   const gate = new Promise<void>((resolve) => {
  168 |     release = resolve;
  169 |   });
  170 |   let loading = false;
  171 |   await page.route(/\/assets\/mp4-[\w-]+\.js/u, async (route) => {
  172 |     loading = true;
  173 |     await gate;
  174 |     await route.continue();
  175 |   });
  176 |   const downloads: string[] = [];
  177 |   page.on('download', (download) => downloads.push(download.suggestedFilename()));
  178 |   await boot(page);
  179 |   await page.getByRole('combobox', { name: 'Format' }).selectOption('mp4');
  180 |   await page.getByRole('button', { name: 'Download MP4', exact: true }).click();
  181 |   await expect.poll(() => loading).toBe(true);
  182 |   await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  183 |   await expect(
  184 |     page.getByRole('dialog', { name: 'Export creation' }).getByText('Video export cancelled.', { exact: true }),
  185 |   ).toBeVisible();
  186 |   release();
  187 |   expect(downloads).toEqual([]);
  188 |   const pending = page.waitForEvent('download');
  189 |   await page.getByRole('button', { name: 'Download MP4', exact: true }).click();
  190 |   await pending;
  191 |   expect(downloads).toHaveLength(1);
  192 | });
  193 |
```
