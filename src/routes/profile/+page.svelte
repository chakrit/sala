<script lang="ts">
	import { logout } from '$lib/api/links'
	import type { PageProps } from './$types'

	let { data }: PageProps = $props()
</script>

<svelte:head><title>Profile | Sala</title></svelte:head>

<main>
	<div class="measure">
		<header>
			<h1>Profile</h1>
			<p>Signed in as <strong>{data.user?.username}</strong></p>
		</header>
		<form method="POST" action={logout}>
			<button>Log out</button>
		</form>
	</div>
</main>
