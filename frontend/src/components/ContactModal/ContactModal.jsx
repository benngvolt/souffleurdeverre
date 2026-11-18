import './ContactModal.scss'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {faXmark} from '@fortawesome/free-solid-svg-icons'
import logoSouffleur from '../../assets/logoSouffleur.svg'
import { useContext } from 'react'
import { Context } from '../../utils/Context'
import { sanitizeHtml } from '../../utils/dossier/dossierData'


function ContactModal({setdisplayContactModal}) {

    // Coordonnées de contact : modifiables depuis le back-office (onglet CONTACT)
    const { contactDetails } = useContext(Context)
    const items = (contactDetails && contactDetails.items) || []

    return  (      
        <section className='contactModal'>
            <button 
                type='button' 
                className='contactModal_closeButton' 
                aria-label="Fermer la modale Contact"
                onClick={()=>setdisplayContactModal(false)}>
                <FontAwesomeIcon 
                    icon={faXmark} 
                    className='contactModal_closeButton_icon'/>
            </button>

            <div className='contactModal_container'>
                <div className='home_title'>
                    <img className='home_title_logo' src={logoSouffleur} alt="logo souffleur de verre"/>
                    <p className='home_title_text'> LE SOUFFLEUR DE VERRE</p>
                </div>
                <div className='contactModal_container_datas'>
                    {items.map((item, index) => (
                        <div className='contactModal_container_datas_block' key={index}>
                            {item.title && <p className='contactModal_container_datas_block_title'>{item.title}</p>}
                            <div
                                className='contactModal_container_datas_block_text--light'
                                dangerouslySetInnerHTML={{ __html: sanitizeHtml(item.html) }}
                            />
                        </div>
                    ))}
                    <div className='contactModal_container_datas_block'>
                        <p className='contactModal_container_datas_block_title'>Crédit</p>
                        <p className='contactModal_container_datas_block_text--light'>Identité visuelle et logo Compagnie Souffleur de Verre © Ben Gibert <br/>
                        <a href='https://www.bengibert.com'>www.bengibert.com</a>
                        </p> 
                    </div>
                </div>
            </div>
        </section>
    )
}

export default ContactModal