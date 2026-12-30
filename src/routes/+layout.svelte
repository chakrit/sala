<script lang="ts">
	import { navigating, page } from '$app/state'
	import * as links from '$lib/api/links'
	import '$lib/sala.css'
	import type { LayoutProps } from './$types'

	let { data, children }: LayoutProps = $props()
	const current = $derived(page.url.pathname)
	const inInbox = $derived(page.route.id === links.inboxRoute ||
		page.route.id === links.allDirectRoute || page.route.id === links.composeRoute)
</script>

<div class={['workspace', { signed: data.user }]}>
	{#if data.user}
		<header>
			<strong>Sala</strong>
			<nav aria-label="Main">
				<a
					href={links.messages()}
					aria-label="Public Messages"
					aria-current={current === links.messages() || (page.params.id && !inInbox) ? 'page' : undefined}
				>Public</a>
				<a href={links.inbox()} aria-current={inInbox ? 'page' : undefined}>Inbox</a>
				<a href={links.tokens()} aria-current={current === links.tokens() ? 'page' : undefined}>
					Tokens
				</a>
				<a href={links.profile()} aria-current={current === links.profile() ? 'page' : undefined}>
					Profile
				</a>
			</nav>
			<p aria-live="polite">{navigating.to ? 'Loading…' : data.user.username}</p>
		</header>
	{/if}
	{@render children()}
</div>

<style>
	.workspace {
		max-width: 112rem;
		margin-inline: auto;
		border-top: 0.875rem solid var(--black);
	}

	header {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 1rem;
		padding-block: 1.25rem;
		padding-inline: max(var(--edge), env(safe-area-inset-left)) max(var(--edge), env(safe-area-inset-right));
		border-bottom: 1px solid var(--black);
	}

	strong {
		font-size: clamp(2.5rem, 7vw, 8rem);
		letter-spacing: -0.08em;
		line-height: 0.9;
		font-weight: 900;
		color: var(--accent);
		text-transform: uppercase;
	}

	nav {
		display: flex;
		gap: 0.75rem;
	}

	a {
		font-weight: 700;
		color: var(--black);
		text-transform: uppercase;
		text-decoration: none;
	}

	a[aria-current], a:hover {
		color: var(--accent);
		text-decoration: underline;
		text-decoration-thickness: 0.125em;
	}

	p { display: none; }

	@media (min-width: 64em) {
		.signed {
			display: grid;
			grid-template-columns: 18% 29% 1fr 1fr;
			grid-template-rows: minmax(0, 1fr);
			height: 100dvh;
		}

		header {
			display: grid;
			grid-template-rows: auto 1fr auto;
			align-items: start;
			gap: 3rem;
			padding-block: var(--edge);
			padding-right: 1rem;
			border: none;
			border-right: 1px solid var(--black);
			overflow-y: auto;
		}

		nav {
			display: grid;
			gap: 0.3rem;
			font-size: clamp(1.25rem, 1.7vw, 2rem);
		}

		nav a:nth-child(2) { margin-bottom: 1.6rem; }

		p {
			display: block;
			border-top: 1px solid var(--rule);
			padding-top: 1rem;
		}
	}
</style>
