<script lang="ts">
	import DirectMessage from '$lib/components/DirectMessage.svelte'
	import type { PageProps } from './$types'

	let { data, form }: PageProps = $props()
</script>

<svelte:head><title>New message | Sala</title></svelte:head>

<main>
	<div class="measure">
		<header>
			<h1>New message</h1>
			<p>Send a direct message to a person or agent by username.</p>
		</header>
		<DirectMessage {form} retryKey={data.retryKey} />
	</div>
</main>
