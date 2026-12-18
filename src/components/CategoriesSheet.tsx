import { useState } from 'preact/hooks';
import { DEFAULT_ICON } from '../data/icons';
import { createUid } from '../services/migration';
import type { Category, Holding, IconSpec } from '../types/finance';
import { BottomSheet } from './BottomSheet';
import { IconBadge } from './IconDisplay';
import { IconPickerSheet } from './IconPickerSheet';

export function CategoriesSheet(props: {
  open: boolean;
  categories: Category[];
  holdings: Holding[];
  onSaveCategories: (categories: Category[]) => void;
  onClose: () => void;
}) {
  const [newName, setNewName] = useState('');
  const [newIcon, setNewIcon] = useState<IconSpec>({ kind: 'svg', value: 'layers', color: '#1d5fa8' });
  const [pickerTarget, setPickerTarget] = useState<'new' | string | null>(null);

  const editingCat =
    pickerTarget && pickerTarget !== 'new'
      ? props.categories.find((c) => c.id === pickerTarget) ?? null
      : null;

  const handleAdd = (e: Event) => {
    e.preventDefault();
    const clean = newName.trim();
    if (!clean) return;
    const next: Category = {
      id: `cat_${createUid()}`,
      name: clean,
      icon: newIcon,
      order: props.categories.length,
    };
    props.onSaveCategories([...props.categories, next]);
    setNewName('');
  };

  const handleRename = (id: string, name: string) => {
    const clean = name.trim();
    if (!clean) return;
    props.onSaveCategories(
      props.categories.map((c) => (c.id === id ? { ...c, name: clean } : c)),
    );
  };

  const handleDelete = (id: string) => {
    if (props.categories.length <= 1) return;
    props.onSaveCategories(props.categories.filter((c) => c.id !== id));
  };

  return (
    <>
      <BottomSheet open={props.open} title="Manage categories" onClose={props.onClose}>
        <form onSubmit={handleAdd} style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '14px' }}>
          <button
            type="button"
            class="icon-btn"
            style={{ border: '1px solid var(--line)' }}
            aria-label="Choose icon for new category"
            onClick={() => setPickerTarget('new')}
          >
            <IconBadge icon={newIcon} size={34} />
          </button>
          <input
            type="text"
            placeholder="New category name"
            value={newName}
            onInput={(e) => setNewName((e.currentTarget as HTMLInputElement).value)}
          />
          <button type="submit" class="btn pri">
            Add
          </button>
        </form>

        <div>
          {props.categories.map((c) => {
            const count = props.holdings.filter((h) => h.categoryId === c.id).length;
            return (
              <div
                key={c.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 0',
                  borderBottom: '1px solid var(--line)',
                }}
              >
                <button
                  type="button"
                  class="icon-btn"
                  aria-label={`Change icon for ${c.name}`}
                  onClick={() => setPickerTarget(c.id)}
                >
                  <IconBadge icon={c.icon} size={38} />
                </button>
                <input
                  type="text"
                  value={c.name}
                  aria-label={`Category name ${c.name}`}
                  onChange={(e) => handleRename(c.id, (e.currentTarget as HTMLInputElement).value)}
                />
                <span class="small mute" style={{ minWidth: '28px', textAlign: 'center' }}>
                  {count}
                </span>
                <button
                  type="button"
                  class="icon-btn"
                  disabled={props.categories.length <= 1 || count > 0}
                  title={count > 0 ? 'Reassign holdings before deleting' : 'Delete category'}
                  aria-label={`Delete ${c.name}`}
                  onClick={() => handleDelete(c.id)}
                >
                  ✕
                </button>
              </div>
            );
          })}
        </div>
        <p class="small mute" style={{ marginBottom: 0 }}>
          Default category icons apply to any holding without its own custom icon, and category colors tint the allocation chart.
        </p>
      </BottomSheet>

      <IconPickerSheet
        open={Boolean(pickerTarget)}
        initial={pickerTarget === 'new' ? newIcon : (editingCat?.icon ?? DEFAULT_ICON)}
        onSave={(ic) => {
          if (pickerTarget === 'new') {
            setNewIcon(ic);
          } else if (pickerTarget) {
            props.onSaveCategories(
              props.categories.map((c) => (c.id === pickerTarget ? { ...c, icon: ic } : c)),
            );
          }
        }}
        onClose={() => setPickerTarget(null)}
      />
    </>
  );
}
