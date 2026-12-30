<script lang="ts">
	import Messages from '$lib/components/Messages.svelte'
	import type { PageProps } from './$types'

	let { data }: PageProps = $props()
</script>

<Messages conversations={data} />
