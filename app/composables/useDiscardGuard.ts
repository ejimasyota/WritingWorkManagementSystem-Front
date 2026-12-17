import { inject, onBeforeUnmount, provide, type InjectionKey } from 'vue';
import { messageFormat } from '../utils/messages';

type Check = () => boolean;
type Confirm = (message: string) => Promise<boolean>;
export const discardConfirmKey: InjectionKey<Confirm> = Symbol('discardConfirm');
const formChecks: InjectionKey<Set<Check>> = Symbol('formChecks');
const navigationChecks: InjectionKey<Set<Check>> = Symbol('navigationChecks');
const editorGuard: InjectionKey<ReturnType<typeof scope>> = Symbol('editorGuard');

function scope(key: InjectionKey<Set<Check>>, extra?: Check, enabled: Check = () => true) {
  const checks = new Set<Check>();
  provide(key, checks);
  const confirm = inject(discardConfirmKey, null);
  const dirty = () => enabled() && (!!extra?.() || [...checks].some(check => check()));
  let pending = false;
  let disposed = false;
  onBeforeUnmount(() => { disposed = true; });

  async function run(action: () => void) {
    if (pending || disposed) return;
    if (dirty()) {
      if (!confirm) throw new Error('確認ダイアログが初期化されていません');
      pending = true;
      try {
        if (!await confirm(messageFormat('CONFIRM', 'C_0027'))) return;
      } finally {
        pending = false;
      }
    }
    if (!disposed && enabled()) action();
  }
  return { dirty, run };
}

function register(key: InjectionKey<Set<Check>>, check: Check) {
  const checks = inject(key, null);
  checks?.add(check);
  onBeforeUnmount(() => checks?.delete(check));
}

export const useNavigationGuard = () => scope(navigationChecks);
export const trackNavigation = (check: Check) => register(navigationChecks, check);
export const useEditorGuard = () => inject(editorGuard, null);
// 表の並べ替えやフィルターは編集中のレコードに含めない。
export const isolateTableControls = () => provide(formChecks, new Set<Check>());
export const trackInput = (check: Check) => register(formChecks, check);

export function useDiscardGuard(extra?: Check, enabled?: Check) {
  const guard = scope(formChecks, extra, enabled);
  provide(editorGuard, guard);
  trackNavigation(guard.dirty);
  return guard;
}
