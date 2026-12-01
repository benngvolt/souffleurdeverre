import { useState } from 'react';
import './Collapse.scss'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
    faChevronDown
} from '@fortawesome/free-solid-svg-icons'


// lazy : le contenu n'est affiché qu'à partir de la première ouverture (longue liste repliée par défaut)
function Collapse({children, title, style, defaultOpen = false, lazy = false}) {


    const [isCollapseOpened, setIsCollapseOpened] = useState(defaultOpen);
    const [hasBeenOpened, setHasBeenOpened] = useState(defaultOpen);
    
    function handleCollapseState() {
        const childrenElement = document.getElementById(`collapsible${title}`);
        if (isCollapseOpened === true) {
            setIsCollapseOpened(false);
        } else {
            setIsCollapseOpened(true);
            setHasBeenOpened(true);
        }
    }

    return (     
        <section className={`collapse collapse--${style}`}> 
            <button type='button' 
                className={isCollapseOpened===false?`collapse_collapseButton collapse_collapseButton--${style}`:`collapse_collapseButton collapse_collapseButton--${style}--open`} 
                onClick={handleCollapseState}
                aria-label={`ouvrir la section ${title}`}
                aria-expanded={isCollapseOpened===false? false : true}
                aria-controls={`collapsible${title}`}>
                <h4>{title}</h4>
                <FontAwesomeIcon icon={faChevronDown} className={isCollapseOpened===false?'collapse_collapseButton_icon collapse_collapseButton_icon--closed':'collapse_collapseButton_icon collapse_collapseButton_icon--opened'}/>
            </button>
            <div id={`collapsible${title}`} className={isCollapseOpened===false?'collapse_children collapse_children--closed':'collapse_children collapse_children--opened'}>
                {(!lazy || hasBeenOpened) && children}
            </div>
        </section>
    )   
}

export default Collapse