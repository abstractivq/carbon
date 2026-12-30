import { tr } from '../i18n';
import { useState } from 'react';
import { useBoards } from '../stores/boardStore';
import { notify } from '../stores/guides';
import { createNumberedBoard } from '../db/seed';
export function useNewBoard() {
  const [creating, begin] = useState(false);
  async function add() {
    if (creating) return;
    begin(true);
    try {
      const b = await createNumberedBoard(useBoards.getState().boards);
      useBoards.setState((s) => ({ boards: [b, ...s.boards] }));
      location.hash = '/board/' + b.id;
    } catch {
      begin(false);
      notify(tr("Не удалось создать доску. Проверь свободное место."));
    }
  }

  return { creating, add };
}
