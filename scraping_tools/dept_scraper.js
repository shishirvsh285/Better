function findAscDoc(test) {
    const docs = [document];
    for (let f = 0; f < window.frames.length; f++) {
        try { docs.push(window.frames[f].document); } catch (e) { /* cross-origin frame */ }
    }
    return docs.find(test);
}

// The ASC page is built from frames, and the department table is not always in frames[2].
const deptDoc = findAscDoc(d => d.getElementsByClassName('table')[0]);
if (!deptDoc) throw new Error('Department table not found. Open the ASC running courses page first.');
data_table = deptDoc.getElementsByClassName('table')[0];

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