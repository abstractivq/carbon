import { tr } from '../i18n';
import { usePrefs } from '../stores/preferences';
import { keyName } from '../lib/hotkeys';
import { DrawTab } from './DrawTab';
import {
  Type,
  PlusSquare,
  Eye,
  PenLine,
  SlidersHorizontal,
  ChevronUp,
  StickyNote,
  ListChecks,
  Images,
  Paperclip,
} from 'lucide-react';
import type { Editor, Tab } from '../hooks/useEditor';
import { Icon } from '../components/UI';
import { Properties } from './CardTab';
import { View } from './ViewTab';
const tabs = [
  ["Создать", PlusSquare],
  ["Рисовать", PenLine],
  ["Карточка", SlidersHorizontal],
  ["Вид", Eye],
] as const;
export function ToolsPanel({ ed }: { ed: Editor }) {
  const keys = usePrefs((p) => p.hotkeys);
  if (!ed.panel) return null;
  function show(tab: Tab) {
    ed.setTab(tab);
    ed.expand(true);
  }
  return (
    <aside className="hc-tools hc-float" onPointerDown={ed.close}>
      <div className="hc-tabs">
        <span
          aria-hidden="true"
          style={{
            translate: 'calc(' + tabs.findIndex(([tab]) => tab === ed.tab) + ' * (100% + 6px)) 0',
          }}
        />
        {tabs.map(([tab, I]) => (
          <Icon key={tab} title={tr(tab)} aria-pressed={tab === ed.tab} onClick={() => show(tab)}>
            <I />
          </Icon>
        ))}
        <Icon title={tr("Свернуть панель")} onClick={() => ed.expand(false)}>
          <ChevronUp />
        </Icon>
      </div>
      <div key={ed.tab} className="hc-options-body">
        {ed.tab === "Создать" && (
          <>
            <button className="hc-create" onClick={() => ed.add()}>
              <StickyNote />
              {tr("Заметка")}<kbd>{keyName('note', keys)}</kbd>
            </button>
            <button
              className="hc-create"
              aria-pressed={ed.tool === 'text'}
              onClick={() => ed.activate(ed.tool === 'text' ? 'cursor' : 'text')}
            >
              <Type />
              {tr("Текст на холсте")}<kbd>{keyName('text', keys)}</kbd>
            </button>
            <button className="hc-create" onClick={() => ed.add(true)}>
              <ListChecks />
              {tr("Чеклист")}<kbd>{keyName('checklist', keys)}</kbd>
            </button>
            <button className="hc-create" onClick={() => ed.attachments.pick('media')}>
              <Images />
              {tr("Медиа")}
            </button>
            <button className="hc-create" onClick={() => ed.attachments.pick('file')}>
              <Paperclip />
              {tr("Файл")}
            </button>
          </>
        )}
        {ed.tab === "Карточка" && <Properties ed={ed} />}
        {ed.tab === "Вид" && <View ed={ed} />}
        {ed.tab === "Рисовать" && <DrawTab ed={ed} />}
      </div>
    </aside>
  );
}
