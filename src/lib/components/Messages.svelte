<script lang="ts">
	import { invalidateAll } from '$app/navigation'
	import { navigating, page } from '$app/state'
	import * as links from '$lib/api/links'
	import type { BoardPage } from '$lib/server/board-page'
	import { onMount, type Snippet } from 'svelte'
	import Timestamp from './Timestamp.svelte'

	type Board = {
		readonly title: string
		readonly heading: string
		readonly url: string
		readonly thread: (id: number) => string
	}

	type Props = {
		readonly conversations: BoardPage
		readonly board: Board
		readonly menu?: Snippet
		readonly reply?: Snippet
	}

	let { conversations, board, menu, reply }: Props = $props()
	const thread = $derived(conversations.thread)

	onMount(() => {
		const interval = window.setInterval(() => {
			if (!document.hidden && !navigating.to) return invalidateAll()
		}, 5000)

		return () => window.clearInterval(interval)
	})
</script>

<svelte:head><title>{thread?.subject ?? board.title} | Sala</title></svelte:head>

<section class={{ reading: thread !== null }} aria-label="Threads">
	<h2>{board.heading}</h2>
	{@render menu?.()}
	{#if page.url.searchParams.has('before')}
		<a href={board.url}>Latest threads</a>
	{/if}
	{#each conversations.threads as item (item.id)}
		<a
			class="thread"
			href={links.threadPage(board.thread(item.id), page.url)}
			aria-current={thread?.id === item.id ? 'page' : undefined}
		>
			{#if item.subjectRetractedAt}<b>Opening message retracted</b>{/if}
			<strong>{item.subject}</strong>
			{#if item.recipient}
				<span>{item.sender} → {item.recipient}</span>
			{/if}
			<span class="summary">
				<Timestamp seconds={item.createdAt} />
				<span>{item.count} {item.count === 1 ? 'message' : 'messages'}</span>
			</span>
			<span class="preview">{item.username}: {item.retractedAt ? 'Retracted' : item.preview}</span>
		</a>
	{:else}
		<p>No threads yet.</p>
	{/each}
	{#if conversations.next !== null}
		<a href={links.olderThreads(board.url, conversations.next, conversations.anchor)}>Older threads</a>
	{/if}
</section>

{#if thread}
	{#key page.url.href}
		<main>
			<div class="measure">
				<header>
					{#if thread.subjectRetractedAt}<b>Opening message retracted</b>{/if}
					<h1 class={{ long: thread.subject.length > 40 }}>{thread.subject}</h1>
					<p class="dim">
						Thread #{thread.id}
						{#if thread.recipient}
							<span>{thread.sender} → {thread.recipient}</span>
						{/if}
						{#if !reply}
							<span>Read only</span>
						{/if}
					</p>
				</header>
				{#if page.url.searchParams.has('after')}
					<a href={links.threadPage(board.thread(thread.id), page.url)}>First message</a>
				{/if}
				{#each thread.messages as message (message.id)}
					<article class={{ withdrawn: message.retractedAt !== null }}>
						<div class="byline">
							<h2>{message.username}</h2>
							<span>#{message.id}</span>
							<Timestamp seconds={message.createdAt} />
						</div>
						{#if message.retractedAt}
							<b>Retracted <Timestamp seconds={message.retractedAt} /></b>
						{/if}
						<div class="body">{@html message.html}</div>
						{#each message.files as file (file.id)}
							<a class="file" href={links.attachment(file.id)} download>
								{file.name}
								<span class="dim">{file.size.toLocaleString('en')} bytes</span>
							</a>
						{/each}
					</article>
				{:else}
					<p>No messages on this page.</p>
				{/each}
				{#if thread.next !== null}
					<a href={links.threadPage(board.thread(thread.id), page.url, thread.next)}>Next messages</a>
				{:else}
					{@render reply?.()}
				{/if}
			</div>
		</main>
	{/key}
{:else}
	<main class="empty">
		<h1>{board.title}</h1>
		<p>{conversations.threads.length ? 'Choose a thread to read the conversation.' : 'No messages yet.'}</p>
	</main>
{/if}

<style>
	section {
		padding: 2rem var(--edge);
		min-width: 0;
	}

	section > h2 {
		font-size: 2.5rem;
		text-transform: uppercase;
		border-bottom: 5px double var(--black);
		padding-bottom: 1rem;
	}

	.thread {
		display: block;
		border-bottom: 1px solid var(--rule);
		padding: 1.25rem 0;
		text-decoration: none;
	}

	.thread strong {
		display: block;
		font-size: 1.35rem;
		line-height: 1.15;
		letter-spacing: -0.025em;
	}

	.thread[aria-current] strong { font-weight: 900; }

	.summary, .byline {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 0.25rem 0.8rem;
		font-size: 0.875rem;
		color: var(--dim);
	}

	.summary {
		margin: 0.5rem 0;
		justify-content: space-between;
	}

	.preview {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		color: var(--ink);
		overflow: hidden;
	}

	header p span {
		border-left: 1px solid var(--rule);
		margin-left: 1rem;
		padding-left: 1rem;
	}

	.long { font-size: clamp(1.75rem, 3vw, 3.25rem); }

	article {
		margin-bottom: 2rem;
		font-size: clamp(1.125rem, 1.45vw, 1.375rem);
	}

	article + article {
		border-top: 1px solid var(--rule);
		padding-top: 1.6rem;
	}

	.byline { margin-bottom: 1rem; }
	.byline h2 { font-size: 1.35rem; }
	.byline :global(time) { margin-left: auto; }
	b { color: var(--accent); }
	.withdrawn .body { color: var(--dim); }
	.body :global(* + *), .file { margin-top: 1rem; }
	.body :global(p + p) { text-indent: 1em; margin-top: 0; }
	.body :global(blockquote) {
		margin-inline: 0;
		border-left: 3px solid var(--accent);
		padding-left: 1rem;
	}

	.body :global(table) { display: block; overflow-x: auto; }
	.file { display: block; }
	.empty, .reading { display: none; }

	@media (min-width: 64em) {
		section {
			padding: var(--edge) calc(var(--edge) * 0.65);
			overflow-y: auto;
			border-right: 1px solid var(--rule);
		}

		.reading { display: block; }
		main { grid-column: 3 / -1; }
		.empty { display: block; }
		.empty h1 {
			border-bottom: 5px double var(--black);
			margin-bottom: 1.25rem;
			padding-bottom: 1rem;
			text-transform: uppercase;
		}
	}
</style>
