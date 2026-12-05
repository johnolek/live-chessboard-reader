<script lang="ts">
  import { IconExternalLink, IconFolder } from "@tabler/icons-svelte-runes";
  import { onMount } from "svelte";
  import { catalogs, type Language } from "./i18n/catalogs";
  import { translations, type LanguageChoice } from "./i18n/translations.svelte";
  import type { ScreenReader } from "./screen_reader.svelte";

  let t = $derived(translations.t);
  const languages = Object.entries(catalogs) as [Language, (typeof catalogs)[Language]][];

  let { reader, ondone }: { reader: ScreenReader; ondone: () => void } = $props();
  let lichessToken = $state("");
  let positionFolder = $state("");

  onMount(async () => {
    lichessToken = await window.chessboardReader.lichessToken();
    positionFolder = await window.chessboardReader.positionFolder();
  });

  async function choosePositionFolder(): Promise<void> {
    await window.chessboardReader.choosePositionFolder();
    positionFolder = await window.chessboardReader.positionFolder();
  }

  async function save(): Promise<void> {
    await window.chessboardReader.saveLichessToken(lichessToken.trim());
    ondone();
  }
</script>

<section class="settings">
  <label class="field">
    {t.language}
    <select value={translations.choice} onchange={(event) => translations.choose(event.currentTarget.value as LanguageChoice)}>
      <option value="system">{t.systemLanguage}</option>
      {#each languages as [language, catalog] (language)}
        <option value={language}>{catalog.languageName}</option>
      {/each}
    </select>
  </label>
  {#if window.chessboardReader.canOutline}
    <label class="switch">
      <input type="checkbox" checked={reader.showOutlines} onchange={(event) => reader.setShowOutlines(event.currentTarget.checked)} />
      {t.showOutlines}
    </label>
  {/if}
  <label class="field">
    {t.lichessToken}
    <input type="password" bind:value={lichessToken} autocomplete="off" spellcheck="false" />
  </label>
  <div class="token-help">
    <button type="button" class="link" onclick={() => window.chessboardReader.openLichessTokenPage()}><IconExternalLink size={16} /> {t.createLichessToken}</button>
    <p class="help">{t.lichessTokenHelp}</p>
  </div>
  <div class="field">
    {t.positionFilesFolder}
    <code class="path">{positionFolder}</code>
    <div class="actions">
      <button type="button" onclick={choosePositionFolder}><IconFolder size={16} /> {t.choose}</button>
    </div>
  </div>
  <div class="actions">
    <button type="button" onclick={save}>{t.done}</button>
  </div>
</section>
