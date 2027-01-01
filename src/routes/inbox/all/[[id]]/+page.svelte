<script lang="ts">
	import * as links from '$lib/api/links'
	import Messages from '$lib/components/Messages.svelte'
	import type { PageProps } from './$types'

	let { data }: PageProps = $props()
	const board = {
		title: 'All direct messages',
		heading: 'All direct messages',
		url: links.allDirect(),
		thread: links.anyDirect
	}
</script>

<Messages conversations={data} {board}>
	{#snippet menu()}
		<a class="primary" href={links.inbox()}>My inbox</a>
	{/snippet}
</Messages>
