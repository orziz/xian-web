import { Resources } from './Official'
import { type Layer, Button, Dialog, useUI } from '../ui/controls'
import { Details, Raw } from '../ui/Details'
import { Panorama } from '../pages/Scene'
import { Travel } from '../pages/Map'
import { ActionForm } from '../actions/ActionForm'
import { BreakPreview, Confirm } from '../actions/Confirm'
import { Planner } from '../actions/Planner'
import { RoleList, Connect } from '../roles/Accounts'
import { Wards } from '../roles/Wards'
import { ObjectInfo } from '../pages/Inventory'
import { Shop, Contract } from '../pages/Market'
import { Bestiary } from '../pages/Bestiary'
import { ResultCard } from '../pages/Battle'
import { HealthDetails } from '../pages/Health'
import { Vacancies } from '../pages/EstateDesk'
import { MenuSheet } from './Navigation'
import { Me, Settings, World, Chronicle, Lookup } from './Dialogs'

export function Overlay({ layer }: { layer: Layer }) {
  const p = layer.props
  const { go } = useUI()
  switch (layer.kind) {
    case 'menu':
      return <MenuSheet />
    case 'resources':
      return (
        <Dialog title="官方资源">
          <Resources />
        </Dialog>
      )
    case 'settings':
      return <Settings />
    case 'login':
      return <Connect tab={p.tab} />
    case 'world':
      return <World />
    case 'me':
      return <Me />
    case 'vacancies':
      return <Vacancies />
    case 'bestiary':
      return <Bestiary id={p.id} zone={p.zone} />
    case 'health':
      return <HealthDetails />
    case 'roles':
      return <RoleList />
    case 'wards':
      return <Wards />
    case 'chronicle':
      return <Chronicle />
    case 'scene':
      return <Panorama />
    case 'battleReceipt':
      return (
        <Dialog title="战斗回执" wide>
          <ResultCard saved={p.receipt} />
          <Raw data={p.data} />
        </Dialog>
      )
    case 'details':
      return (
        <Dialog title={String(p.title || '详情')} wide>
          {p.lead && <p className="lead">{p.lead}</p>}
          {p.reply && (
            <Button onClick={() => go('chat', { channel: 'dm', to: p.reply, toName: p.toName })}>
              私信回应
            </Button>
          )}
          <Details data={p.data} />
        </Dialog>
      )
    case 'travel':
      return <Travel id={p.id} />
    case 'form':
      return <ActionForm path={p.path} values={p.values} />
    case 'plan':
      return <Planner initial={p} />
    case 'confirm':
      return <Confirm cmd={p.cmd} />
    case 'break':
      return <BreakPreview cmd={p.cmd} />
    case 'lookup':
      return <Lookup {...p} />
    case 'target':
      return <ObjectInfo o={p.o} type={p.type} />
    case 'contract':
      return <Contract ct={p.ct} />
    case 'shop':
      return <Shop o={p.o} />
    default:
      return null
  }
}
