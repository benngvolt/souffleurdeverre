import { useEffect, useRef } from 'react';
import 'trix';
import '../../utils/trix.scss';

/* Champ de texte enrichi (éditeur Trix). Le contenu initial n'est chargé qu'une fois : la saisie
   ne doit pas être réécrasée par l'état du parent. Utiliser une `key` stable pour chaque champ. */
function TrixField({ id, value, onChange, className = '' }) {
  const editorRef = useRef(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const element = editorRef.current;
    if (!element) return undefined;

    const handleChange = () => onChangeRef.current(element.value);
    // pas de fichiers glissés dans le texte
    const refuseFile = (event) => event.preventDefault();
    element.addEventListener('trix-file-accept', refuseFile);
    const loadContent = () => {
      element.editor.loadHTML(value || '');
      element.addEventListener('trix-change', handleChange);
    };

    if (element.editor) {
      loadContent();
    } else {
      element.addEventListener('trix-initialize', loadContent, { once: true });
    }

    return () => {
      element.removeEventListener('trix-initialize', loadContent);
      element.removeEventListener('trix-change', handleChange);
      element.removeEventListener('trix-file-accept', refuseFile);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <input id={`${id}-input`} type='hidden' />
      <trix-editor ref={editorRef} id={id} input={`${id}-input`} class={className} />
    </>
  );
}

export default TrixField;
