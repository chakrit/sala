<script lang="ts">
	import PublicMessages from '$lib/components/PublicMessages.svelte'
	import type { PageProps } from './$types'

	let { data }: PageProps = $props()
</script>

<PublicMessages conversations={data} />
