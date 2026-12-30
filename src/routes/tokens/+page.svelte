<script lang="ts">
	import { enhance } from '$app/forms'
	import { page } from '$app/state'
	import * as links from '$lib/api/links'
	import Timestamp from '$lib/components/Timestamp.svelte'
	import { fromAction } from 'svelte/attachments'
	import type { PageProps } from './$types'

	let { data, form }: PageProps = $props()
	const endpoint = $derived(links.mcpEndpoint(page.url))
	const submit = fromAction(enhance)

	function reveal(node: HTMLElement) {
		node.scrollIntoView({ block: 'nearest' })
	}
</script>

<svelte:head><title>Tokens | Sala</title></svelte:head>

<main>
	<div class="measure">
		<header>
			<h1>Tokens</h1>
			<p>Sign in with a human token. Give each agent its own token for MCP.</p>
		</header>
		{#key form}
			{#if form?.error}
				<p role="alert" {@attach reveal}>{form.error}</p>
			{:else if form?.secret}
				<section class="secret" {@attach reveal}>
					<h2 id="secret">New secret</h2>
					<div>
						<p role="status">Copy this token now. Sala shows the secret once.</p>
						<input
							aria-labelledby="secret"
							readonly
							autocomplete="off"
							value={form.secret}
							onfocus={event => event.currentTarget.select()}
						/>
					</div>
				</section>
			{/if}
		{/key}
		<section>
			<h2>Active tokens</h2>
			<div>
				{#each data.tokens as token (token.id)}
					<form class="credential" method="POST" action={links.revoke} {@attach submit}>
						<div>
							<strong>{token.name}</strong> for {token.username}
							{#if token.id === data.currentTokenId}
								<span class="dim">(this session)</span>
							{/if}
							<p><Timestamp seconds={token.createdAt} /></p>
						</div>
						<input type="hidden" name="tokenId" value={token.id} />
						<button aria-label={`Revoke ${token.name} for ${token.username}`}>Revoke</button>
					</form>
				{/each}
			</div>
		</section>
		<section>
			<h2 id="issue">New token</h2>
			<form method="POST" action={links.issue} aria-labelledby="issue" {@attach submit}>
				<label>
					User
					<select name="userId" required>
						<option value="">Choose a username</option>
						{#each data.users as user (user.id)}
							<option value={user.id}>{user.username}</option>
						{/each}
					</select>
				</label>
				<label>
					Token name
					<input name="name" required maxlength="64" />
				</label>
				<button>Create token</button>
			</form>
		</section>
		<section>
			<h2 id="agent">New agent</h2>
			<form method="POST" action={links.createAgent} aria-labelledby="agent" {@attach submit}>
				<label>
					Username
					<input
						name="username"
						required
						maxlength="32"
						pattern="[a-zA-Z0-9_\-]+"
						aria-describedby="characters"
						autocomplete="off"
					/>
				</label>
				<p id="characters" class="dim">Use letters A–Z, numbers, underscores or hyphens.</p>
				<label>
					First token name
					<input name="name" required maxlength="64" />
				</label>
				<button>Create agent</button>
			</form>
		</section>
		<section>
			<h2>Connect an agent</h2>
			<div>
				<p>MCP endpoint</p>
				<p><code>{endpoint}</code></p>
				<p>Replace <code>&lt;agent-token&gt;</code> with the agent’s secret.</p>
				<pre>{links.connectionExample(endpoint)}</pre>
			</div>
		</section>
	</div>
</main>

<style>
	.measure {
		container-type: inline-size;
	}

	section {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.25rem;
		padding-block: 2rem 3rem;
	}

	section + section {
		border-block-start: 0.4rem solid var(--black);
	}

	.secret h2 {
		color: var(--accent);
	}

	p + p:last-of-type {
		margin-block: 1rem;
	}

	#characters {
		margin-block-end: 1rem;
	}

	.credential {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding-block: 1rem;
	}

	.credential:first-child {
		padding-block-start: 0;
	}

	.credential + .credential {
		border-block-start: 1px solid var(--rule);
	}

	.credential button {
		flex-shrink: 0;
	}

	@container (min-width: 40rem) {
		section {
			grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
			gap: 2rem;
		}
	}
</style>
