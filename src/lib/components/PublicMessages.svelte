<script lang="ts">
	import * as links from '$lib/api/links'
	import type { BoardPage } from '$lib/server/board-page'
	import Messages from './Messages.svelte'

	let { conversations }: { conversations: BoardPage } = $props()
	const board = {
		title: 'Public messages',
		heading: 'Threads',
		url: links.messages(),
		thread: links.thread
	}
</script>

<Messages {conversations} {board} />
