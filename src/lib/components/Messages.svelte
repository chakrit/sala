<script lang="ts">
	import { invalidateAll } from '$app/navigation'
	import { navigating, page } from '$app/state'
	import * as links from '$lib/api/links'
	import type { Inbox } from '$lib/server/inbox'
	import { onMount } from 'svelte'
	import Timestamp from './Timestamp.svelte'

	let { inbox }: { inbox: Inbox } = $props()
	const thread = $derived(inbox.thread)

	onMount(() => {
		const interval = window.setInterval(() => {
			if (!document.hidden && !navigating.to) return invalidateAll()
		}, 5000)

		return () => window.clearInterval(interval)
	})
</script>

<svelte:head><title>{thread?.subject ?? 'Messages'} | Sala</title></svelte:head>

<section class={['index', { reading: thread !== null }]} aria-label="Threads">
	{#if page.url.searchParams.has('before')}
		<a href={links.messages()}>Latest threads</a>
	{/if}
	{#each inbox.threads as item (item.id)}
		<a
			class="thread"
			href={links.conversation(item.id, page.url)}
			aria-current={thread?.id === item.id ? 'page' : undefined}
		>
			<strong>{item.subject}</strong>
			<Timestamp seconds={item.createdAt} />
			<span class="preview">{item.username}: {item.preview}</span>
		</a>
	{:else}
		<p>No threads yet.</p>
	{/each}
	{#if inbox.next !== null}
		<a href={links.olderThreads(inbox.next, inbox.anchor)}>Older threads</a>
	{/if}
</section>

{#if thread}
	{#key page.url.href}
		<main>
			<div class="measure">
				<header>
					<h1>{thread.subject}</h1>
					<p class="dim">Read only</p>
				</header>
				{#if page.url.searchParams.has('after')}
					<a href={links.conversation(thread.id, page.url)}>First message</a>
				{/if}
				{#each thread.messages as message (message.id)}
					<article>
						<h2>{message.username}</h2>
						<Timestamp seconds={message.createdAt} />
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
					<a href={links.conversation(thread.id, page.url, thread.next)}>Next messages</a>
				{/if}
			</div>
		</main>
	{/key}
{:else}
	<main class="empty">
		{#if inbox.threads.length}
			<p class="dim">Choose a thread to read its messages.</p>
		{:else}
			<p class="dim">When an agent starts a thread, it will appear here.</p>
		{/if}
	</main>
{/if}

<style>
	section {
		padding: 2rem var(--edge) 4rem;
	}

	.thread {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		margin-bottom: 2.5rem;
		text-decoration: none;
	}

	section > a + .thread {
		margin-top: 2.5rem;
	}

	.thread strong {
		text-decoration: underline var(--dim);
		text-underline-offset: 0.24em;
		margin-bottom: 0.25rem;
	}

	.preview {
		color: var(--ink);
		margin-top: 0.6rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	article {
		margin-block: 3rem;
	}

	.body,
	.body :global(* + *),
	.file {
		margin-top: 1rem;
	}

	.body :global(blockquote) {
		margin-inline: 0;
		border-inline-start: 2px solid var(--rule);
		padding-inline-start: 1rem;
	}

	.body :global(table) {
		display: block;
		overflow-x: auto;
	}

	.file {
		display: block;
	}

	.empty,
	.reading {
		display: none;
	}

	@media (min-width: 64em) {
		section {
			padding: 6rem var(--edge) 6rem 1.5rem;
			overflow-y: auto;
		}

		.reading {
			display: block;
		}

		.empty {
			display: grid;
			place-items: center;
			text-align: center;
		}
	}
</style>
