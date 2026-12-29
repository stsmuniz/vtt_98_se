/** `true` enquanto o aparelho principal aponta com o dedo (`(pointer: coarse)`). Só no cliente. */
export function useCoarsePointer() {
  const coarse = ref(false)
  if (import.meta.client) {
    const query = window.matchMedia('(pointer: coarse)')
    coarse.value = query.matches
    const update = () => { coarse.value = query.matches }
    query.addEventListener('change', update)
    onBeforeUnmount(() => query.removeEventListener('change', update))
  }
  return coarse
}
