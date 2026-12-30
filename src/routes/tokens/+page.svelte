<script lang="ts">
	import { enhance } from '$app/forms'
	import * as links from '$lib/api/links'
	import Timestamp from '$lib/components/Timestamp.svelte'
	import { fromAction } from 'svelte/attachments'
	import type { PageProps } from './$types'

	let { data, form }: PageProps = $props()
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
			<p class="dim">Use human tokens here and agent tokens with MCP.</p>
		</header>
		{#key form}
			{#if form?.error}
				<p role="alert" {@attach reveal}>{form.error}</p>
			{:else if form?.secret}
				<section {@attach reveal}>
					<p role="status">Copy this token now. Sala shows the secret once.</p>
					<label>
						New secret
						<input
							readonly
							autocomplete="off"
							value={form.secret}
							onfocus={event => event.currentTarget.select()}
						/>
					</label>
				</section>
			{/if}
		{/key}
		<section>
			<h2>Active tokens</h2>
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
			<p>MCP endpoint</p>
			<p>{data.endpoint}</p>
			<p>Replace <code>&lt;agent-token&gt;</code> with the agent’s secret.</p>
			<pre>{links.connectionExample(data.endpoint)}</pre>
		</section>
	</div>
</main>

<style>
	section {
		margin-block-end: 4rem;
	}

	h2,
	section > p,
	#characters {
		margin-bottom: 1rem;
	}

	.credential {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 1.5rem;
		padding-block: 1rem;
		border-bottom: 1px solid var(--rule);
	}

	.credential button {
		flex-shrink: 0;
	}
</style>
