const API = 'http://localhost:4000/api';

function $(id){ return document.getElementById(id); }

// Auth UI
function refreshAuth(){
  const token = localStorage.getItem('token');
  const authButtons = document.getElementById('authButtons');
  const userMenu = document.getElementById('userMenu');
  if(!authButtons || !userMenu) return;
  if(token){ authButtons.classList.add('hidden'); userMenu.classList.remove('hidden'); }
  else { userMenu.classList.add('hidden'); authButtons.classList.remove('hidden'); }
}
function logout(){ localStorage.removeItem('token'); localStorage.removeItem('user'); refreshAuth(); window.location.href='index.html'; }

async function signup(){
  const body = { name:$('#name').value, email:$('#email').value, phone:$('#phone').value, password:$('#password').value };
  const r = await fetch(API+'/auth/signup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const d = await r.json();
  if(r.ok){ localStorage.setItem('token',d.token); localStorage.setItem('user',JSON.stringify(d.user)); window.location.href='dashboard.html'; }
  else alert(d.message||'Sign up failed');
}
async function login(){
  const body = { email:$('#email').value, password:$('#password').value };
  const r = await fetch(API+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const d = await r.json();
  if(r.ok){ localStorage.setItem('token',d.token); localStorage.setItem('user',JSON.stringify(d.user)); window.location.href='dashboard.html'; }
  else alert(d.message||'Login failed');
}

// KPIs & Campaigns
async function loadHome(){
  const kpiRaised = document.getElementById('kpiRaised');
  const kpiDonors = document.getElementById('kpiDonors');
  const kpiCampaigns = document.getElementById('kpiCampaigns');
  const list = document.getElementById('campaignList');
  if(!list) return;
  const r = await fetch(API+'/campaigns/public');
  const d = await r.json();
  if(kpiRaised) kpiRaised.textContent = '₹ '+(d.kpis.totalRaised||0);
  if(kpiDonors) kpiDonors.textContent = d.kpis.donors||0;
  if(kpiCampaigns) kpiCampaigns.textContent = d.campaigns.length;
  list.innerHTML = d.campaigns.map(c=>`
    <div class="card">
      <h3>${c.title}</h3>
      <p>${c.description}</p>
      <div>Goal: ₹ ${c.goal} • Raised: ₹ ${c.raised||0}</div>
      <a class="btn" href="donate.html">Donate</a>
    </div>
  `).join('');
}

async function loadProjects(){
  const projects = document.getElementById('projectsContainer');
  const past = document.getElementById('pastContainer');
  if(!projects) return;
  const r = await fetch(API+'/campaigns/public');
  const d = await r.json();
  projects.innerHTML = d.campaigns.filter(c=>c.active).map(c=>`<div class="card"><h3>${c.title}</h3><p>${c.description}</p></div>`).join('');
  past.innerHTML = d.campaigns.filter(c=>!c.active).map(c=>`<div class="card"><h3>${c.title}</h3><p>${c.description}</p></div>`).join('');
}

async function loadDonate(){
  const sel = document.getElementById('donateCampaign');
  if(!sel) return;
  const r = await fetch(API+'/campaigns/public');
  const d = await r.json();
  sel.innerHTML = d.campaigns.filter(c=>c.active).map(c=>`<option value="${c._id}">${c.title}</option>`).join('');
}

async function startDonation(){
  const campaignId = $('#donateCampaign').value;
  const amount = parseInt($('#donateAmount').value,10);
  const token = localStorage.getItem('token');
  if(!token){ window.location.href='login.html'; return; }
  const res = await fetch(API+'/donations/create-order',{
    method:'POST',
    headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},
    body:JSON.stringify({campaignId, amount})
  });
  const data = await res.json();
  if(!res.ok){ $('#donateMessage').textContent = data.message || 'Failed to start payment.'; return; }
  const options = {
    key: data.key,
    amount: data.order.amount,
    currency: data.order.currency,
    name: 'Ramchandra Seva Trust',
    description: 'Donation',
    order_id: data.order.id,
    handler: async function (response) {
      const verify = await fetch(API+'/donations/verify',{
        method:'POST',
        headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},
        body:JSON.stringify({...response, orderId:data.order.id})
      });
      const done = await verify.json();
      if(verify.ok){ 
        $('#donateMessage').textContent = 'Thank you! Payment successful. Receipt will be available in Dashboard.'; 
      } else {
        $('#donateMessage').textContent = done.message || 'Payment verification failed.'; 
      }
    },
    prefill: JSON.parse(localStorage.getItem('user')||'{}'),
    theme: { color: '#0f766e' },
  };
  var rzp = new Razorpay(options);
  rzp.open();
}

async function loadDashboard(){
  const tbody = document.querySelector('#donationTable tbody');
  if(!tbody) return;
  const token = localStorage.getItem('token');
  if(!token){ window.location.href='login.html'; return; }
  const r = await fetch(API+'/donations/my',{headers:{'Authorization':'Bearer '+token}});
  const d = await r.json();
  tbody.innerHTML = d.map(x=>`<tr>
    <td>${new Date(x.createdAt).toLocaleString()}</td>
    <td>${x.campaign?.title||'-'}</td>
    <td>${x.amount}</td>
    <td>${x.receiptUrl ? `<a href="${API.replace('/api','')+x.receiptUrl}" target="_blank">Download</a>` : '-'}</td>
  </tr>`).join('');
}

async function sendMessage(e){
  e.preventDefault();
  $('contactMsg').textContent = 'Thanks! We will reach out shortly.';
}

document.addEventListener('DOMContentLoaded',()=>{
  refreshAuth();
  loadHome();
  loadProjects();
  loadDonate();
  loadDashboard();
});
