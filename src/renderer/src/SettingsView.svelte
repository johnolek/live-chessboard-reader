<script lang="ts">
  import { IconFolder } from "@tabler/icons-svelte-runes";
  import { onMount } from "svelte";
  import { t } from "./i18n";

  let { ondone }: { ondone: () => void } = $props();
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
    {t.lichessToken}
    <input type="password" bind:value={lichessToken} autocomplete="off" spellcheck="false" />
  </label>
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
