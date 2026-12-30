<script lang="ts">
	let { seconds }: { seconds: number } = $props()
	const date = $derived(new Date(seconds * 1000))
	const format = new Intl.DateTimeFormat('en-GB', {
		dateStyle: 'medium',
		timeStyle: 'short',
		timeZone: 'UTC'
	})
</script>

<time datetime={date.toISOString()}>{format.format(date)} UTC</time>
