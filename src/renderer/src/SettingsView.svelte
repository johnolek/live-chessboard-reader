<script lang="ts">
  import { onMount } from "svelte";

  let { ondone }: { ondone: () => void } = $props();
  let lichessToken = $state("");

  onMount(async () => {
    lichessToken = await window.chessboardReader.lichessToken();
  });

  async function save(): Promise<void> {
    await window.chessboardReader.saveLichessToken(lichessToken.trim());
    ondone();
  }
</script>

<section class="settings">
  <label class="field">
    Lichess token
    <input type="password" bind:value={lichessToken} autocomplete="off" spellcheck="false" />
  </label>
  <div class="actions">
    <button type="button" onclick={save}>Done</button>
  </div>
</section>
