import config from "../app.config";

test("자동 화면 기록 끄기가 RNFB 기본값을 덮어쓴다(tools:replace)", async () => {
  const mod = (config as any).mods.android.manifest;
  const { modResults } = await mod({
    ...config,
    modRequest: {},
    modResults: { manifest: { $: {}, application: [{ $: {} }] } },
  });

  expect(modResults.manifest.$["xmlns:tools"]).toBe("http://schemas.android.com/tools");
  expect(modResults.manifest.application[0]["meta-data"]).toEqual([
    {
      $: {
        "android:name": "google_analytics_automatic_screen_reporting_enabled",
        "android:value": "false",
        "tools:replace": "android:value",
      },
    },
  ]);
});
