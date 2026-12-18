import React, { useEffect, useState } from 'react'
import './Tickets.css'
import search from '../../../img/search.svg'
import { auth, db } from '../../../firebase'
import { doc, getDoc, setDoc, collection, getDocs, updateDoc, arrayUnion } from 'firebase/firestore'
import { onAuthStateChanged } from 'firebase/auth'
import pencil from '../../../img/pencil.png' 
import close from '../../../img/close.svg'

const Tickets = () => {

  const [typeTickets, setTypeTickets] = useState('my')
  const [selectType, setSelectType] = useState('hold')

  const [dropOpen, setDropOpen] = useState(false)
  const [selectedEmployee, setSelectedEmployee] = useState('All employees')

  const [tickets, setTickets] = useState([]) 
  const [getEmployee, setGetEmployee] = useState([])

  const [detailTickets, setDetailTickets] = useState(false)
  const [getInfoTickets, setGetInfoTickets] = useState([])
  const [saveTicketsUpdate, setSaveTicketsUpdate] = useState('')

    useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          const ticketsSnapshot = await getDocs(collection(db, 'tickets'))
          const allTickets = ticketsSnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          }))
          const myTickets = allTickets.filter(ticket => ticket.authorUid === user.uid)

          if (typeTickets === 'my') {
            setTickets(myTickets)
          } else {
            setTickets(allTickets)
          }

          const usersSnapshot = await getDocs(collection(db, 'users'))
          const allUsers = usersSnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          }))
          const employeeNames = allUsers.map(emp => emp.name)
          setGetEmployee(employeeNames)

        } catch (error) {
          console.log("Ошибка:", error.message)
        }
      } else {
        console.log('Not User')
      }
    })
    
    return () => unsubscribe()
  }, [typeTickets])

  const changeTicketStatus = async(newStatus) => {
    const update = {...getInfoTickets, ticketStatus: newStatus}
    setGetInfoTickets(update)
    setTickets(prev => prev.map(t => t.id === getInfoTickets.id ? update : t))
    try{
      await updateDoc(doc(db, 'tickets', getInfoTickets.id), {
        ticketStatus: newStatus,
      })
    }catch(error){
      console.log(error.masseage)
    }
  }

  const saveTickets = async() => {

    const newComment = {
      text: saveTicketsUpdate,
      createdAt: new Date()
    }

    const addUpdateTickets = {...getInfoTickets, update: [...(getInfoTickets.update), newComment]}
    setGetInfoTickets(addUpdateTickets)
    try{
      await updateDoc(doc(db, 'tickets', getInfoTickets.id), {
        update: arrayUnion(newComment)
      })  
    }catch(error){
      console.log(error.message)
    }
  }

  return (
    <div className='ticketsWrapper'>
      <div className='blockTitle'>
        <h1>Tickets</h1>
      </div>

      <div className='contentBlock'>
        <div className='countBlock'>
          <div className='choiceTypeTickets'>
            <button className={typeTickets === 'my' ? 'choiceTypeTickets_myActive' : 'choiceTypeTickets_myInactive'} onClick={() => setTypeTickets('my')}>My tickets</button>
            <button className={typeTickets === 'all' ? 'choiceTypeTickets_allActive' : 'choiceTypeTickets_allInactive'} onClick={() => setTypeTickets('all')}>All tickets</button>
          </div>
        </div>
        <div className='gradationTickets'>
            <button className={selectType === 'hold' ? 'gradationTickets__holdActive' : 'gradationTickets__holdInactive'} onClick={() => setSelectType('hold')}>
              <p className='gradationTickets__holdActive_text'>On Hold</p>
              {typeTickets === 'my' ? <p className='gradationTickets__holdActive_count'>18</p> : <p className='gradationTickets__holdInactive_count'>15</p>}
            </button>

            <button className={selectType === 'resolved' ? 'gradationTickets__resolvedActive' : 'gradationTickets__resolvedInactive'} onClick={() => setSelectType('resolved')}>
              <p className='gradationTickets__resolvedActive_text'>Resolved</p>
              {typeTickets === 'my' ? <p className='gradationTickets__resolvedActive_count'>47</p> : <p className='gradationTickets__resolvedInactive_count'>125</p>}
            </button>

            <button className={selectType === 'total' ? 'gradationTickets__totalActive' : 'gradationTickets__totalInactive'} onClick={() => setSelectType('total')}>
              <p className='gradationTickets__totalActive_text'>Total</p>
              {typeTickets === 'my' ? <p className='gradationTickets__totalActive_count'>138</p> : <p className='gradationTickets__totalInactive_count'>1225</p>}
            </button>
        </div>

        <div className='searchCustomer'>
          <div className='searchCustomer__inputBlock'>
            <div className='searchCustomer__inputBlock_img'>
              <img src={search}/>
            </div>
            <input
              className='searchCustomer__inputBlock_input'
              placeholder='Search by lead email...'
            ></input>
          </div>
          
          {typeTickets === 'all' ? (
            <div className='searchCustomer'>

              <button
                className='searchCustomer__select'
                onClick={() => setDropOpen(!dropOpen)}
              >
                {selectedEmployee}
                <span className={dropOpen ? 'arrowActive' : 'arrow'}>⌄</span>
              </button>

              {dropOpen && (
                <div className='searchCustomer__dropBox'>
                  {getEmployee.map((employee) => (
                    <button
                      key={employee}
                      onClick={() => {
                        setSelectedEmployee(employee)
                        setDropOpen(false)
                      }}
                    >
                      {employee}
                    </button>
                  ))}
                </div>
              )}

            </div>
          ) : null}
        </div>

        {typeTickets === 'all' ? (
          <div className='ticketList'>
            <div className='ticketList__header'>
              <div>LEAD EMAIL</div>
              <div>AGENT</div>
              <div>PREVIEW</div>
              <div>STATUS</div>
              <div>DATE</div>
              <div></div>
            </div>

            <div className='ticketList__content'>
              {tickets.map((item) => (
                <>
                  <div className='ticketList__content_leadEmail'>{item.leadEmail}</div>
                  <div className='ticketList__content_manager'>{item.authorId}</div>
                  <div className='ticketList__content_leadQuestion'>{item.leadQuestion}</div>
                  <div className='ticketList__content_blockStatus'>
                    <div className={item.ticketStatus === 'hold' ? 'ticketList__content_blockStatus_hold' : 'ticketList__content_blockStatus_resolved'}><div className={item.ticketStatus === 'hold' ? 'ticketList__content_blockStatus_hold_circle' : 'ticketList__content_blockStatus_resolved_circle'}></div><span>{item.ticketStatus}</span></div>
                  </div>
                  <div>{item.createdAt ? new Date(item.createdAt.seconds * 1000).toLocaleDateString() : 'No date'}</div>
                  <div className='ticketList__content_imgBlock'>
                    <img onClick={() => {
                        setDetailTickets(true)
                        setGetInfoTickets(item)
                      }}
                      src={pencil}/>
                  </div>
                </>
              ))}
            </div>
          </div>
        ) : (
          <div className='ticketList'>
            <div className='ticketList__header'>
              <div>LEAD EMAIL</div>
              <div>AGENT</div>
              <div>PREVIEW</div>
              <div>STATUS</div>
              <div>DATE</div>
              <div></div>
            </div>

            <div className='ticketList__content'>
              {tickets.map((item) => (
                <>
                  <div>{item.leadEmail}</div>
                  <div>{item.authorId}</div>
                  <div>{item.leadQuestion}</div>
                  <div>{item.ticketStatus}</div>
                  <div>{item.createdAt ? new Date(item.createdAt.seconds * 1000).toLocaleDateString() : 'No date'}</div>
                  <div></div>
                </>
              ))}
            </div>
          </div>
        )}
      </div>
      {detailTickets === true ? (
        <div className='detailsTickets'>
          <div className='detailsTickets__wrapperBlock'>
            <div className='detailsTickets__wrapperBlock_titleBlock'>
              <div className='detailsTickets__wrapperBlock_titleBlock_title'>Tickets - {getInfoTickets.leadEmail}</div>
              <img className='detailsTickets__wrapperBlock_titleBlock_close' src={close} onClick={() => setDetailTickets(false)}/>
            </div>
            <div className='detailsTickets__wrapperBlock_descriptionBlock'>

              <div className='detailsTickets__wrapperBlock_descriptionBlock_firstLine'>
                <div className='detailsTickets__wrapperBlock_descriptionBlock_firstLine_leadEmail'>
                  <div>Lead email</div>
                  <div>{getInfoTickets.leadEmail}</div>
                </div>
                <div className='detailsTickets__wrapperBlock_descriptionBlock_firstLine_agentName'>
                  <div>Assigned agent</div>
                  <div>{getInfoTickets.authorId}</div>
                </div>
              </div>

              <div className='detailsTickets__wrapperBlock_descriptionBlock_secondLine'>
                <div className='detailsTickets__wrapperBlock_descriptionBlock_secondLine_created'>
                  <div>Created</div>
                  <div>{getInfoTickets.createdAt ? new Date(getInfoTickets.createdAt.seconds * 1000).toLocaleDateString('en-ES', {year: 'numeric', day: 'numeric', month:'short'}) : 'No date'}</div>
                </div>
                <div className='detailsTickets__wrapperBlock_descriptionBlock_secondLine_update'>
                  <div>Last update</div>
                  <div>{getInfoTickets.authorId}</div>
                </div>
              </div>

              <div className='detailsTickets__wrapperBlock_descriptionBlock_status'>
                <button onClick={() => changeTicketStatus('hold')} className={getInfoTickets.ticketStatus === 'hold' ? 'detailsTickets__wrapperBlock_descriptionBlock_status_holdActive' : 'detailsTickets__wrapperBlock_descriptionBlock_status_holdInactive'}>Hold</button>
                <button onClick={() => changeTicketStatus('resolved')} className={getInfoTickets.ticketStatus === 'resolved' ? 'detailsTickets__wrapperBlock_descriptionBlock_status_resolvedActive' : 'detailsTickets__wrapperBlock_descriptionBlock_status_resolvedInactive'}>Resolved</button>
              </div>

              <div className='detailsTickets__wrapperBlock_descriptionBlock_leadQuestion'>
                <div className='detailsTickets__wrapperBlock_descriptionBlock_leadQuestion_title'>What did the lead write / ask?</div>
                <textarea className='detailsTickets__wrapperBlock_descriptionBlock_leadQuestion_text'>{getInfoTickets.leadQuestion}</textarea>
              </div>

              <div className='detailsTickets__wrapperBlock_descriptionBlock_result'>
                <div className='detailsTickets__wrapperBlock_descriptionBlock_result_title'>What was done / result</div>
                <textarea className='detailsTickets__wrapperBlock_descriptionBlock_result_text'>{getInfoTickets.resolveQuestion}</textarea>
              </div>

              {getInfoTickets.ticketStatus === 'hold' ? (
                <div className='detailsTickets__wrapperBlock_descriptionBlock_nextStep'>
                  <div className='detailsTickets__wrapperBlock_descriptionBlock_nextStep_title'>What did the lead write / ask?</div>
                  <textarea 
                    className='detailsTickets__wrapperBlock_descriptionBlock_nextStep_text' 
                    value={saveTicketsUpdate}
                    onChange={(e) => setSaveTicketsUpdate(e.target.value)}
                  ></textarea>
                </div>
              ) : null}
                <div className='detailsTickets__wrapperBlock_descriptionBlock_line'></div>

                <div className='detailsTickets__wrapperBlock_descriptionBlock_history'>Change History</div>

                <div className='detailsTickets__wrapperBlock_descriptionBlock_firstCommentBlock'>
                  <div>
                    <div className='detailsTickets__wrapperBlock_descriptionBlock_firstCommentBlock_circle'></div>
                    <div className='detailsTickets__wrapperBlock_descriptionBlock_firstCommentBlock_lineUnderCircle'></div>
                  </div>

                  <div>
                    <div className='detailsTickets__wrapperBlock_descriptionBlock_firstCommentBlock_descriptionTickets'>Status changed to Hold</div>
                    <div className='detailsTickets__wrapperBlock_descriptionBlock_firstCommentBlock_action'>Moved to Hold</div>
                    <div className='detailsTickets__wrapperBlock_descriptionBlock_firstCommentBlock_author'>{getInfoTickets.authorId}</div>
                  </div>
                </div>

                <div className='detailsTickets__wrapperBlock_descriptionBlock_addNote'>
                  {getInfoTickets.update.map((item) => (
                    <div className='detailsTickets__wrapperBlock_descriptionBlock_addNote_item'>
                      <div className='detailsTickets__wrapperBlock_descriptionBlock_addNote_item_left'>
                        <div className='detailsTickets__wrapperBlock_descriptionBlock_addNote_indicate'>
                          <div className='detailsTickets__wrapperBlock_descriptionBlock_addNote_indicate_circle'></div>
                          <div className='detailsTickets__wrapperBlock_descriptionBlock_addNote_indicate_line'></div>
                        </div>
                        <div className='detailsTickets__wrapperBlock_descriptionBlock_addNote_desckBlock'>
                          <div className='detailsTickets__wrapperBlock_descriptionBlock_addNote_desckBlock_title'>Note added</div>
                          <div className='detailsTickets__wrapperBlock_descriptionBlock_addNote_desckBlock_text'>{item.text}</div>
                          <div className='detailsTickets__wrapperBlock_descriptionBlock_addNote_desckBlock_author'>{getInfoTickets.authorId}</div>
                        </div>
                      </div>

                      <div className='detailsTickets__wrapperBlock_descriptionBlock_addNote_time'>
                        {item.createdAt
                          ? new Date(item.createdAt).toLocaleDateString('en-ES', {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : null}
                      </div>
                    </div>
                  ))}
                </div>

                {getInfoTickets.ticketStatus === 'resolved' ? (
                  <div className='detailsTickets__wrapperBlock_descriptionBlock_addNote_resolved'>
                    <div className='detailsTickets__wrapperBlock_descriptionBlock_addNote_resolved_infoBlock'>
                      <div className='detailsTickets__wrapperBlock_descriptionBlock_addNote_resolved_infoBlock_indicate'>
                        <div className='detailsTickets__wrapperBlock_descriptionBlock_addNote_resolved_infoBlock_indicate_circle'></div>
                        <div className='detailsTickets__wrapperBlock_descriptionBlock_addNote_resolved_infoBlock_indicate_line'></div>
                      </div>
                      <div className='detailsTickets__wrapperBlock_descriptionBlock_addNote_resolved_infoBlock_resolvedinfo'>
                        <div className='detailsTickets__wrapperBlock_descriptionBlock_addNote_resolved_infoBlock_resolvedinfo_title'>Resolved</div>
                        <div className='detailsTickets__wrapperBlock_descriptionBlock_addNote_resolved_infoBlock_resolvedinfo_text'>text</div>
                        <div className='detailsTickets__wrapperBlock_descriptionBlock_addNote_resolved_infoBlock_resolvedinfo_name'>{getInfoTickets.authorId}</div>
                      </div>
                    </div>

                    
                  </div>
                ) : null}
              
            </div>
            <div className='detailsTickets__wrapperBlock_confirmBlock'>
              <button onClick={() => setDetailTickets(false)}>Cancel</button>
              <button onClick={() => saveTickets()}>Save changes</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export default Tickets