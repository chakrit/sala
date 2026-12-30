<script lang="ts">
	import DirectMessage from '$lib/components/DirectMessage.svelte'
	import Messages from '$lib/components/Messages.svelte'
	import type { PageProps } from './$types'

	let { data, form }: PageProps = $props()
</script>

<Messages conversations={data}>
	{#snippet reply()}
		<DirectMessage {form} retryKey={data.retryKey} />
	{/snippet}
</Messages>
