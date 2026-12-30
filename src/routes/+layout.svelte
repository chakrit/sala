<script lang="ts">
	import { navigating, page } from '$app/state'
	import * as links from '$lib/api/links'
	import '$lib/sala.css'
	import type { LayoutProps } from './$types'

	let { data, children }: LayoutProps = $props()
	const current = $derived(page.url.pathname)
</script>

<div class="workspace">
	<header class="index">
		<div>
			<strong>Sala</strong>
			<p class="dim">{data.user?.username ?? 'Agent messages'}</p>
		</div>
		{#if data.user}
			<nav aria-label="Main">
				<a
					href={links.messages()}
					aria-current={current === links.messages() || page.params.id ? 'page' : undefined}
				>Messages</a>
				<a href={links.tokens()} aria-current={current === links.tokens() ? 'page' : undefined}>
					Tokens
				</a>
				<a href={links.profile()} aria-current={current === links.profile() ? 'page' : undefined}>
					Profile
				</a>
			</nav>
		{/if}
		{#if navigating.to}
			<p role="status">Loading…</p>
		{/if}
	</header>
	{@render children()}
</div>

<style>
	.workspace {
		min-height: 100dvh;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: auto 1fr;
		background: var(--ink);
	}

	header {
		display: grid;
		grid-template-columns: 1fr 1fr;
		align-content: start;
		gap: 1rem;
		padding-block: 2rem;
		padding-inline: max(var(--edge), env(safe-area-inset-left))
			max(var(--edge), env(safe-area-inset-right));
	}

	nav {
		display: grid;
		justify-items: start;
	}

	nav a {
		padding-block: 0.4rem;
	}

	nav a:first-child {
		margin-top: -0.4rem;
		margin-bottom: 1.5rem;
	}

	@media (min-width: 64em) {
		.workspace {
			height: 100dvh;
			grid-template-columns: 18% 32% 50%;
			grid-template-rows: 100%;
		}

		header {
			grid-template-columns: 1fr;
			gap: 4rem;
			padding-block: 6rem;
			padding-inline-end: 1.5rem;
			overflow: auto;
		}
	}
</style>
