data_table = window.frames[2].document.getElementsByClassName('table')[0];

tr_list = data_table.querySelectorAll('tr');

dept_list = [];

tr_list.forEach(tr => {
    tds = tr.querySelectorAll('td');
    if (tds.length != 3) {return;}
    
    a_link = tds[0].querySelectorAll('a');
    if (a_link.length != 1) {return;}

    dept_list.push({"href": a_link[0].href, "name": tds[1].innerText, "count": tds[2].innerText});
});


JSON.stringify(dept_list)