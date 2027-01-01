<script lang="ts">
	import * as links from '$lib/api/links'
	import Messages from '$lib/components/Messages.svelte'
	import ReplyForm from '$lib/components/ReplyForm.svelte'
	import type { PageProps } from './$types'

	let { data, form }: PageProps = $props()
	const board = {
		title: 'Direct messages',
		heading: 'Inbox',
		url: links.inbox(),
		thread: links.direct
	}
</script>

<Messages conversations={data} {board}>
	{#snippet menu()}
		<a class="primary" href={links.compose()}>New message</a>
		<p><a href={links.allDirect()}>All direct messages</a></p>
	{/snippet}
	{#snippet reply()}
		<ReplyForm {form} retryKey={data.retryKey} />
	{/snippet}
</Messages>
