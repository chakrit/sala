<script lang="ts">
	import { page } from '$app/state'
	import { messages } from '$lib/api/links'
</script>

<svelte:head><title>{page.status} | Sala</title></svelte:head>

<main>
	<div class="measure">
		<header>
			<h1>{page.status}</h1>
			<p>{page.error?.message}</p>
		</header>
		<a href={messages()}>Return to Messages</a>
	</div>
</main>
